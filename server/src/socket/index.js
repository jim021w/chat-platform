const socketIO = require('socket.io');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { User, Friendship } = require('../models');

let io = null;
// 维护每个用户当前活跃的 socket 连接集合
const onlineUsers = new Map(); // key: userId, value: Set<socketId>

function init(server) {
    io = socketIO(server, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST']
        }
    });

    // 认证中间件：在客户端连接时验证 token
    io.use(async (socket, next) => {
        const token = socket.handshake.auth.token;
        if (!token) {
            return next(new Error('未提供认证令牌'));
        }
        try {
            const secretKey = process.env.JWT_SECRET || "MySuperSecretKey_ChatApp_2024!@#";
            const decoded = jwt.verify(token, secretKey);
            const user = await User.findByPk(decoded.userId, {
                attributes: ['id', 'username', 'nickname', 'avatar']
            });
            if (!user) {
                return next(new Error('用户不存在'));
            }
            socket.user = user;
            next();
        } catch (err) {
            next(new Error('令牌无效'));
        }
    });

    io.on('connection', async (socket) => {
        const userId = socket.user.id;
        console.log(`✅ 用户 ${socket.user.nickname} 上线`);
        // 加入个人房间，方便定向推送
        socket.join(`user:${userId}`);

        // ========== 在线状态管理 ==========
        // 记录连接
        if (!onlineUsers.has(userId)) {
            onlineUsers.set(userId, new Set());
        }
        onlineUsers.get(userId).add(socket.id);

        // 如果这是该用户的第一个连接（从离线变为在线），通知所有好友
        if (onlineUsers.get(userId).size === 1) {
            broadcastFriendStatus(userId, 'online');
        }
        // 向刚连接的用户发送当前所有在线好友的状态
        try {
            const friendIds = await getFriendIds(userId);
            const onlineFriendIds = friendIds.filter(fid => onlineUsers.has(fid));
            socket.emit('friends-status', { onlineUserIds: onlineFriendIds });
        } catch (err) {
            console.error('获取好友在线状态失败:', err);
        }

        const chatService = require('../services/chatService');

        socket.on('message', async (data) => {
            try {
                const { conversation_id, message_type, content } = data;
                const senderId = socket.user.id;

                const msgData = await chatService.sendMessage(
                    conversation_id,
                    senderId,
                    message_type || 'text',
                    content
                );

                socket.emit('ack', {
                    localId: data.localId,
                    serverId: msgData.message_id,
                    created_at: msgData.created_at,
                });
            } catch (error) {
                console.error('消息发送失败:', error.message);
                socket.emit('error', { message: error.message });
            }
        });

        socket.on('revoke_message', async (data, ack) => {
            try {
                await chatService.revokeMessage(
                    data.conversation_id,
                    data.message_id,
                    socket.user.id
                );
                ack && ack({ success: true });
            } catch (err) {
                ack && ack({ error: err.message });
                socket.emit('error', { message: err.message });
            }
        });

        socket.on('kicked_from_group', (data) => {
            // 仅用于服务端推送，客户端监听
        });

        // ========== TRTC 信令事件转发 ==========
        socket.on('trtc_call_offer', (data) => {
            const { toUserId, roomId, callerInfo, callType } = data;
            io.to(`user:${toUserId}`).emit('trtc_call_incoming', {
                roomId,
                callerInfo,
                callType: callType || 'audio',
            });
        });

        socket.on('trtc_call_answer', (data) => {
            const { toUserId, roomId } = data;
            console.log(`[TRTC信令] 用户 ${socket.user.nickname} 已接听，房间:${roomId}`);
            io.to(`user:${toUserId}`).emit('trtc_call_answer', {
                roomId,
                from: socket.user.id,
            });
        });

        socket.on('trtc_call_hangup', (data) => {
            const { toUserId } = data;
            console.log(`[TRTC信令] 用户 ${socket.user.nickname} 挂断，通知用户:${toUserId}`);
            io.to(`user:${toUserId}`).emit('trtc_call_hangup', {
                from: socket.user.id,
            });
        });

        socket.on('trtc_audio_status', (data) => {
            console.log(`[TRTC音频] 房间:${data.roomId}, 状态:${data.status}, 对端用户:${data.fromUserId}`);
        });

        // ========== 断开连接 ==========
        socket.on('disconnect', async () => {
            console.log(`❌ 用户 ${socket.user.nickname} 离线`);
            const sockets = onlineUsers.get(userId);
            if (sockets) {
                sockets.delete(socket.id);
                // 当该用户所有连接都断开时，通知好友
                if (sockets.size === 0) {
                    onlineUsers.delete(userId);
                    broadcastFriendStatus(userId, 'offline');
                }
            }
        });
    });

    return io;
}
// 获取用户的所有好友ID
async function getFriendIds(userId) {
    const friendships = await Friendship.findAll({
        where: {
            status: 'accepted',
            [Op.or]: [{ user_id: userId }, { friend_id: userId }],
        },
    });
    const friendIds = new Set();
    friendships.forEach(f => {
        if (f.user_id === userId) friendIds.add(f.friend_id);
        if (f.friend_id === userId) friendIds.add(f.user_id);
    });
    return [...friendIds];
}
// 向某用户的所有好友广播在线状态变化
async function broadcastFriendStatus(userId, status) {
    try {
        // 查找所有已接受的好友关系
        const friendships = await Friendship.findAll({
            where: {
                status: 'accepted',
                [Op.or]: [
                    { user_id: userId },
                    { friend_id: userId },
                ],
            },
        });
        const friendIds = new Set();
        friendships.forEach(f => {
            if (f.user_id === userId) friendIds.add(f.friend_id);
            if (f.friend_id === userId) friendIds.add(f.user_id);
        });

        const event = status === 'online' ? 'friend-online' : 'friend-offline';
        friendIds.forEach(fid => {
            io.to(`user:${fid}`).emit(event, { userId });
        });
    } catch (err) {
        console.error('广播好友状态失败:', err);
    }
}

function getIO() {
    if (!io) throw new Error('Socket.IO 未初始化');
    return io;
}

module.exports = { init, getIO };