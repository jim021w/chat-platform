// server/src/routes/trtcAuth.js
const express = require('express');
const router = express.Router();
const { generateUserSig } = require('../services/trtcService');
const { v4: uuidv4 } = require('uuid');

router.get('/trtc/credentials', (req, res) => {
    const userId = req.user.id.toString(); // 使用自己的用户ID
    const roomId = Math.floor(100000 + Math.random() * 900000); // 生成一个6位随机房间号

    const userSig = generateUserSig(userId);

    // 获取 SDKAppID
    const sdkAppId = 1600141304;

    res.json({
        sdkAppId,
        userId,
        userSig,  // 返回鉴权签名
        roomId,   // 返回随机房间号
    });
});
module.exports = router;