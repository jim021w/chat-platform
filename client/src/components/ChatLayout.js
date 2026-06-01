import React, { useState } from 'react';
import { Routes, Route, Navigate, useParams, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import ChatWindow from './ChatWindow';
import FriendPanel from './FriendPanel';
import { useAuth } from '../context/AuthContext';
import IncomingCallHandler from './IncomingCallHandler';
import EditProfileModal from './EditProfileModal';
import WallPanel from './WallPanel';
import { useTRTCGlobal } from '../context/TRTCContext';

function ChatWindowWrapper() {
    const { id } = useParams();
    return <ChatWindow key={id} conversationId={id} />;
}

function ChatLayout() {
    const { user, logout } = useAuth();
    const [activeTab, setActiveTab] = useState('chats');
    const [showProfileModal, setShowProfileModal] = useState(false);
    const { callState, callType } = useTRTCGlobal();
    const navigate = useNavigate();   // ★ 获取导航函数

    return (
        <div className="chat-layout">
            <header className="chat-header">
                <div className="header-left">
                    <h1>💬 ChatApp</h1>
                </div>
                <div className="header-right">
                    <div className="user-profile" onClick={() => setShowProfileModal(true)}>
                        <img
                            src={user?.avatar || '/default-avatar.png'}
                            alt="头像"
                            className="header-avatar"
                        />
                        <div className="user-text">
                            <span className="user-nickname">{user?.nickname}</span>

                        </div>
                    </div>
                    <button
                        className="btn-wall-header"
                        onClick={() => navigate(`/chat/wall/${user.id}`)}
                        title="我的留言板"
                    >
                        📝 留言板
                    </button>
                    <button className="btn-logout" onClick={logout} title="退出登录">
                        退出
                    </button>
                </div>
            </header>

            <div className="chat-body">
                <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
                <main className="chat-main">
                    <Routes>
                        <Route path="/" element={
                            <div className="welcome-message">请选择一个对话或联系人</div>
                        } />
                        <Route path="conversation/:id" element={<ChatWindowWrapper />} />
                        <Route path="friends" element={<FriendPanel />} />
                        <Route path="*" element={<Navigate to="/chat" />} />
                        <Route path="wall/:userId" element={<WallPanel />} />
                    </Routes>
                </main>
            </div>
            <IncomingCallHandler />
            {showProfileModal && <EditProfileModal onClose={() => setShowProfileModal(false)} />}
            <div style={{ display: (callState === 'connected' && callType === 'video') ? 'block' : 'none' }}>
                <div id="remote-video-container" className="remote-video" />
                <div id="local-video-container" className="local-video-pip" />
            </div>
        </div>
    );
}

export default ChatLayout;