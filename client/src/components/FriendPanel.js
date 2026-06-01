import React, { useState, useEffect, useCallback, useRef } from 'react';
import api from '../api';
import { useSocket } from '../context/SocketContext';
import GroupTree from './friends/GroupTree';
import AddFriend from './friends/AddFriend';
import FriendRequests from './friends/FriendRequests';
import SentRequests from './friends/SentRequests';

function FriendPanel() {
    const [activeSection, setActiveSection] = useState('list');
    const socket = useSocket();
    const [refreshKey, setRefreshKey] = useState(0);
    const [onlineMap, setOnlineMap] = useState({}); // { userId: true }

    useEffect(() => {
        if (!socket) return;

        const handleNotification = (notif) => {
            if (['friend_request', 'friend_accepted', 'friend_deleted'].includes(notif.type)) {
                setRefreshKey(prev => prev + 1);
            }
        };

        // 初始化在线状态
        const handleFriendsStatus = ({ onlineUserIds }) => {
            const map = {};
            onlineUserIds.forEach(id => { map[id] = true; });
            setOnlineMap(map);
        };

        // 好友上线
        const handleFriendOnline = ({ userId }) => {
            setOnlineMap(prev => ({ ...prev, [userId]: true }));
        };

        // 好友离线
        const handleFriendOffline = ({ userId }) => {
            setOnlineMap(prev => {
                const newMap = { ...prev };
                delete newMap[userId];
                return newMap;
            });
        };

        socket.on('notification', handleNotification);
        socket.on('friends-status', handleFriendsStatus);
        socket.on('friend-online', handleFriendOnline);
        socket.on('friend-offline', handleFriendOffline);

        return () => {
            socket.off('notification', handleNotification);
            socket.off('friends-status', handleFriendsStatus);
            socket.off('friend-online', handleFriendOnline);
            socket.off('friend-offline', handleFriendOffline);
        };
    }, [socket]);

    return (
        <div className="friend-panel">
            <div className="friend-tabs">
                <button onClick={() => setActiveSection('list')} className={activeSection === 'list' ? 'active' : ''}>好友列表</button>
                <button onClick={() => setActiveSection('add')} className={activeSection === 'add' ? 'active' : ''}>添加好友</button>
                <button onClick={() => setActiveSection('requests')} className={activeSection === 'requests' ? 'active' : ''}>好友请求</button>
                <button onClick={() => setActiveSection('sent')} className={activeSection === 'sent' ? 'active' : ''}>已发送</button>
            </div>
            <div className="friend-content">
                {activeSection === 'list' && <GroupTree refreshKey={refreshKey} onlineMap={onlineMap} />}
                {activeSection === 'add' && <AddFriend />}
                {activeSection === 'requests' && <FriendRequests onRefresh={() => setRefreshKey(k => k + 1)} />}
                {activeSection === 'sent' && <SentRequests />}
            </div>
        </div>
    );
}

export default FriendPanel;