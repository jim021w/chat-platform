import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';

function WallPanel() {
    const { userId } = useParams();
    const socket = useSocket();
    const { user } = useAuth();
    const [messages, setMessages] = useState([]);
    const [newMsg, setNewMsg] = useState('');
    const [wallOwner, setWallOwner] = useState(null);

    useEffect(() => {
        // 获取留言板所有者信息
        api.get(`/users/${userId}`)
            .then(res => setWallOwner(res.data.user))
            .catch(err => console.error('获取用户信息失败', err));

        // 获取留言列表
        api.get(`/wall/${userId}`)
            .then(res => setMessages(res.data))
            .catch(err => {
                if (err.response?.status === 403) alert('只有好友才能查看留言板');
            });
    }, [userId]);

    // 监听新留言
    useEffect(() => {
        if (!socket) return;
        const handler = (data) => {
            if (data.wallOwnerId === parseInt(userId)) {
                setMessages(prev => [data.message, ...prev]);
            }
        };
        socket.on('new_wall_message', handler);
        return () => socket.off('new_wall_message', handler);
    }, [socket, userId]);

    const handleSend = async () => {
        if (!newMsg.trim()) return;
        try {
            await api.post(`/wall/${userId}`, { content: newMsg });
            setNewMsg('');
        } catch (err) {
            alert(err.response?.data?.error || '留言失败');
        }
    };

    const handleDelete = async (msgId) => {
        if (!window.confirm('确定删除这条留言？')) return;
        try {
            await api.delete(`/wall/${msgId}`);
            setMessages(prev => prev.filter(m => m.id !== msgId));
        } catch (err) {
            alert('删除失败');
        }
    };

    return (
        <div className="wall-panel">
            <h2 className="wall-title">
                {wallOwner && (
                    <img
                        src={wallOwner.avatar || '/default-avatar.png'}
                        alt=""
                        className="wall-owner-avatar"
                    />
                )}
                {wallOwner?.nickname || '用户'} 的留言板
            </h2>
            <div className="wall-input">
                <input
                    type="text"
                    placeholder="给好友留言..."
                    value={newMsg}
                    onChange={e => setNewMsg(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSend()}
                />
                <button className="btn-chat"  onClick={handleSend}>发送</button>
            </div>
            <div className="wall-messages">
                {messages.map(msg => (
                    <div key={msg.id} className="wall-item">
                        <img
                            src={msg.Sender?.avatar || '/default-avatar.png'}
                            alt=""
                            className="wall-item-avatar"
                        />
                        <div className="wall-content">
                            <div className="wall-sender">{msg.Sender?.nickname}</div>
                            <div className="wall-text">{msg.content}</div>
                        </div>
                        {(msg.senderId === user.id || msg.wallOwnerId === user.id) && (
                            <button className="btn-delete" onClick={() => handleDelete(msg.id)}>删除</button>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}

export default WallPanel;