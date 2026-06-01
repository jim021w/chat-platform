import React, { useEffect, useState } from 'react';
import api from '../api';
import { uploadFile } from '../uploadService';

const DEFAULT_STICKERS = [
    { id: 'd1', url: '/sticker1.png' },
    { id: 'd2', url: '/sticker2.png' },
    { id: 'd3', url: '/sticker3.png' },
    { id: 'd4', url: '/sticker4.png' },
    { id: 'd5', url: '/sticker5.png' },
    { id: 'd6', url: '/sticker6.gif' },
    // 可根据需要增加
];

function StickerPanel({ onSelect }) {
    const [customStickers, setCustomStickers] = useState([]);
    const [uploading, setUploading] = useState(false);

    // 加载用户自定义贴图
    const loadCustomStickers = async () => {
        try {
            const res = await api.get('/stickers');
            setCustomStickers(res.data); // 数组中每个对象包含 id, url
        } catch (err) {
            console.error('加载自定义贴图失败', err);
        }
    };

    useEffect(() => {
        loadCustomStickers();
    }, []);

    // 处理文件上传并添加为自定义贴图
    const handleUploadSticker = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setUploading(true);
        try {
            const data = await uploadFile(file); // 返回 { url, filename, size }
            // 调用 API 添加到用户贴图库
            await api.post('/stickers', { url: data.url });
            // 重新加载列表以包含新贴图
            await loadCustomStickers();
        } catch (err) {
            alert('贴图上传失败：' + (err.response?.data?.error || err.message));
        } finally {
            setUploading(false);
        }
    };

    // 删除自定义贴图
    const handleDelete = async (stickerId) => {
        if (!window.confirm('确定删除该贴图？')) return;
        try {
            await api.delete(`/stickers/${stickerId}`);
            setCustomStickers(prev => prev.filter(s => s.id !== stickerId));
        } catch (err) {
            alert('删除失败');
        }
    };

    return (
        <div className="sticker-panel">
            {/* 默认贴图区 */}
            <div className="sticker-section-label">默认贴图</div>
            <div className="sticker-grid">
                {DEFAULT_STICKERS.map((sticker) => (
                    <img
                        key={sticker.id}
                        src={sticker.url}
                        alt="默认贴图"
                        className="sticker-item"
                        onClick={() => onSelect(sticker.url)}
                    />
                ))}
            </div>

            {/* 自定义贴图区 */}
            <div className="sticker-section-label">
                我的贴图
                <label className="btn-voice-call">
                    {uploading ? '上传中...' : '+ 上传'}
                    <input
                        type="file"
                        hidden
                        accept="image/*"
                        onChange={handleUploadSticker}
                        disabled={uploading}
                    />
                </label>
            </div>
            <div className="sticker-grid">
                {customStickers.map((sticker) => (
                    <div key={sticker.id} className="sticker-item-wrapper">
                        <img
                            src={sticker.url}
                            alt="自定义贴图"
                            className="sticker-item"
                            onClick={() => onSelect(sticker.url)}
                        />
                        <button
                            className="delete-sticker-btn"
                            onClick={() => handleDelete(sticker.id)}
                            title="删除"
                        >
                            ×
                        </button>
                    </div>
                ))}
                {customStickers.length === 0 && !uploading && (
                    <div className="empty-hint">暂无自定义贴图</div>
                )}
            </div>
        </div>
    );
}

export default StickerPanel;