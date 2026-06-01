import React from 'react';
import { useAuth } from '../context/AuthContext';

function VoiceCallUI({
    callState, caller, onAccept, onReject, onHangup, onDismiss,
    callType, remoteVideoMuted, isSwapped, onSwap,
}) {
    const { user } = useAuth();
    if (callState === 'idle') return null;
    const displayCallType = caller?.callType || callType;

    const isVideo = displayCallType === 'video';
    const typeLabel = isVideo ? '视频' : '语音';

    return (
        <div className="voice-call-overlay">
            <div className="voice-call-card">
                {callState === 'calling' && (
                    <div>
                        <p>正在呼叫 {caller?.nickname || '对方'}（{typeLabel}通话）...</p>
                        <button onClick={onHangup}>取消</button>
                    </div>
                )}
                {callState === 'ringing' && (
                    <div>
                        <p>{caller?.nickname || '对方'} 邀请你进行{typeLabel}通话</p>
                        <button onClick={onAccept}>接听</button>
                        <button onClick={onReject}>拒绝</button>
                    </div>
                )}
                {callState === 'connected' && (
                    <div>
                        <p>{typeLabel}通话中 ...</p>
                        {isVideo && (
                            <div className="video-toolbar">
                                <button onClick={onSwap} className="btn-swap-camera">
                                    🔄 {isSwapped ? '还原画面' : '交换画面'}
                                </button>
                            </div>
                        )}
                        {isVideo && remoteVideoMuted && (
                            <div className="video-muted-notice">对方摄像头未开启或已关闭</div>
                        )}
                        <button onClick={onHangup}>挂断</button>
                    </div>
                )}
                {callState === 'ended' && (
                    <div>
                        <p>通话已结束</p>
                        <button onClick={onDismiss}>关闭</button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default VoiceCallUI;