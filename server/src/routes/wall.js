const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { WallMessage, Friendship, User } = require('../models');
const { getIO } = require('../socket');

// 检查是否为好友（双方 accepted 状态）
async function isFriend(userId, targetUserId) {
    const friendship = await Friendship.findOne({
        where: {
            status: 'accepted',
            [Op.or]: [
                { user_id: userId, friend_id: targetUserId },
                { user_id: targetUserId, friend_id: userId },
            ],
        },
    });
    return !!friendship;
}

// 获取某用户的留言板（需要是好友才能查看）
router.get('/:userId', async (req, res, next) => {
    try {
        const targetUserId = parseInt(req.params.userId);
        // 允许用户自己查看自己的留言板，否则需要是好友
        if (req.user.id !== targetUserId && !(await isFriend(req.user.id, targetUserId))) {
            return res.status(403).json({ error: '只有好友才能查看留言板' });
        }
        const messages = await WallMessage.findAll({
            where: { wallOwnerId: targetUserId },
            order: [['createdAt', 'DESC']],
            include: [
                { model: User, as: 'Sender', attributes: ['id', 'nickname', 'avatar'] },
            ],
            limit: 50,
        });
        res.json(messages);
    } catch (err) {
        next(err);
    }
});

// 给好友留言
router.post('/:userId', async (req, res, next) => {
    try {
        const targetUserId = parseInt(req.params.userId);
        if (targetUserId === req.user.id) {
            return res.status(400).json({ error: '不能给自己留言' });
        }
        if (!(await isFriend(req.user.id, targetUserId))) {
            return res.status(403).json({ error: '只有好友才能留言' });
        }
        const { content } = req.body;
        if (!content || !content.trim()) {
            return res.status(400).json({ error: '留言内容不能为空' });
        }
        const message = await WallMessage.create({
            wallOwnerId: targetUserId,
            senderId: req.user.id,
            content: content.trim(),
        });

        // 实时通知留言板所有者
        const io = getIO();
        io.to(`user:${targetUserId}`).emit('new_wall_message', {
            wallOwnerId: targetUserId,
            message: {
                id: message.id,
                content: message.content,
                createdAt: message.createdAt,
                Sender: {
                    id: req.user.id,
                    nickname: req.user.nickname,
                    avatar: req.user.avatar,
                },
            },
        });

        res.status(201).json(message);
    } catch (err) {
        next(err);
    }
});

// 删除留言（只能删除自己发的，或留言板所有者可以删除别人给自己的留言）
router.delete('/:messageId', async (req, res, next) => {
    try {
        const message = await WallMessage.findByPk(req.params.messageId);
        if (!message) return res.status(404).json({ error: '留言不存在' });
        // 允许删除：发送者 OR 留言板所有者
        if (message.senderId !== req.user.id && message.wallOwnerId !== req.user.id) {
            return res.status(403).json({ error: '无权删除该留言' });
        }
        await message.destroy();
        res.json({ success: true });
    } catch (err) {
        next(err);
    }
});

module.exports = router;