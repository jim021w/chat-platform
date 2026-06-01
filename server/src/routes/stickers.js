const express = require('express');
const router = express.Router();
const { UserSticker } = require('../models');

// 获取当前用户的所有自定义贴图
router.get('/', async (req, res, next) => {
    try {
        const stickers = await UserSticker.findAll({
            where: { user_id: req.user.id },
            order: [['createdAt', 'DESC']],
        });
        res.json(stickers);
    } catch (err) {
        next(err);
    }
});

// 添加自定义贴图（仅记录 URL，文件已由 /upload 接口存储）
router.post('/', async (req, res, next) => {
    try {
        const { url } = req.body;
        if (!url) return res.status(400).json({ error: '贴图地址不能为空' });
        const sticker = await UserSticker.create({
            user_id: req.user.id,
            url,
        });
        res.status(201).json(sticker);
    } catch (err) {
        next(err);
    }
});

// 删除贴图
router.delete('/:id', async (req, res, next) => {
    try {
        const sticker = await UserSticker.findOne({
            where: { id: req.params.id, user_id: req.user.id },
        });
        if (!sticker) return res.status(404).json({ error: '贴图不存在' });
        await sticker.destroy();
        res.json({ success: true });
    } catch (err) {
        next(err);
    }
});

module.exports = router;