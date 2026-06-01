import React, { useState, useRef } from 'react';
import api from '../api';
import { uploadFile } from '../uploadService';
import { useAuth } from '../context/AuthContext';

function EditProfileModal({ onClose }) {
    const { user, updateUser } = useAuth();
    const [nickname, setNickname] = useState(user?.nickname || '');
    const [avatar, setAvatar] = useState(user?.avatar || '');
    const [signature, setSignature] = useState(user?.signature || '');   // ★ 新增
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef(null);

    const handleAvatarUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setUploading(true);
        try {
            const data = await uploadFile(file);
            setAvatar(data.url);
        } catch (err) {
            alert('头像上传失败');
        } finally {
            setUploading(false);
        }
    };

    const handleSave = async () => {
        if (!nickname.trim()) return alert('昵称不能为空');
        try {
            const res = await api.put('/users/profile', {
                nickname: nickname.trim(),
                avatar: avatar || user.avatar,
                signature: signature.trim(),   // ★ 提交签名
            });
            updateUser(res.data.user);         // 更新后的 user 应包含 signature
            onClose();
        } catch (err) {
            alert(err.response?.data?.error || '保存失败');
        }
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal edit-profile-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h3>编辑个人资料</h3>
                    <button className="close-btn" onClick={onClose}>×</button>
                </div>

                <div className="avatar-section">
                    <div className="avatar-wrapper" onClick={() => fileInputRef.current.click()}>
                        <img
                            src={avatar || user?.avatar || '/default-avatar.png'}
                            alt="头像"
                            className="profile-avatar"
                        />
                        {uploading && <div className="avatar-overlay">上传中...</div>}
                    </div>
                    <input
                        type="file"
                        ref={fileInputRef}
                        hidden
                        accept="image/*"
                        onChange={handleAvatarUpload}
                    />
                    <p className="avatar-hint">点击头像更换图片</p>
                </div>

                <div className="nickname-section">
                    <label>昵称</label>
                    <input
                        type="text"
                        value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                        placeholder="输入新昵称"
                        maxLength="20"
                    />
                </div>

                {/* ★ 新增个性签名编辑区 */}
                <div className="nickname-section">
                    <label>签名</label>
                    <input
                        type="text"
                        value={signature}
                        onChange={(e) => setSignature(e.target.value)}
                        placeholder="写一句话介绍自己"
                        maxLength="100"
                    />
                </div>

                <div className="modal-buttons">
                    <button className="btn-cancel" onClick={onClose}>取消</button>
                    <button className="btn-save" onClick={handleSave} disabled={uploading}>
                        {uploading ? '保存中...' : '保存'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default EditProfileModal;