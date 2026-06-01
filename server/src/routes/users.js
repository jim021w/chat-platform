const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { User } = require('../models');

// GET /api/v1/users/me
router.get('/me', (req, res) => {
  res.json({ user: req.user });
});
// PUT /api/v1/users/profile
router.put('/profile', async (req, res, next) => {
    try {
        const { nickname, avatar, signature } = req.body;   // ★ 解构出 signature
        if (!nickname || !nickname.trim()) {
            return res.status(400).json({ error: '昵称不能为空' });
        }

        // 更新当前登录用户
        await User.update(
            {
                nickname: nickname.trim(),
                avatar: avatar || req.user.avatar,
                signature: signature ?? req.user.signature,   // ★ 更新签名，注意 null/undefined 处理
            },
            { where: { id: req.user.id } }
        );

        // 返回更新后的用户信息（包含签名）
        const updatedUser = await User.findByPk(req.user.id, {
            attributes: ['id', 'username', 'nickname', 'avatar', 'signature'] // ★ 包含 signature
        });

        res.json({ user: updatedUser });
    } catch (err) {
        next(err);
    }
});
// GET /api/v1/users/search?keyword=xxx
router.get('/search', async (req, res, next) => {
  try {
    const { keyword } = req.query;

    // 如果没有提供关键字，直接返回空数组
    if (!keyword || keyword.trim() === '') {
      return res.json([]);
    }

    const users = await User.findAll({
      where: {
        // 排除自己
        id: { [Op.ne]: req.user.id },
        // 用户名或昵称模糊匹配
        [Op.or]: [
          { username: { [Op.like]: `%${keyword}%` } },
          { nickname: { [Op.like]: `%${keyword}%` } },
        ],
      },
      attributes: ['id', 'username', 'nickname', 'avatar'],
      limit: 25, // 限制返回数量，防止性能问题
    });

    res.json(users);
  } catch (err) {
    next(err);
  }
});
// GET /api/v1/users/:id
router.get('/:id', async (req, res, next) => {
    try {
        const user = await User.findByPk(req.params.id, {
            attributes: ['id', 'nickname', 'avatar', 'signature']
        });
        if (!user) return res.status(404).json({ error: '用户不存在' });
        res.json({ user });
    } catch (err) {
        next(err);
    }
});
module.exports = router;