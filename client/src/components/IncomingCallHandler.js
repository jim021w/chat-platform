import React from 'react';
import { useTRTCGlobal } from '../context/TRTCContext';
import VoiceCallUI from './VoiceCallUI';

function IncomingCallHandler() {
    // 在 IncomingCallHandler 组件中
    const {
        callState, callType, incomingCaller, remoteStream,
        acceptCall, rejectCall, hangup, dismiss, remoteVideoMuted, isSwapped, toggleSwap,
    } = useTRTCGlobal();
    // 检查当前 URL 是否正在与来电者聊天，若是则交给 ChatWindow 处理，这里不渲染
    if (callState === 'ringing' && incomingCaller) {
        const path = window.location.pathname;
        const match = path.match(/\/chat\/conversation\/private_(\d+)_(\d+)/);
        if (match) {
            const id1 = parseInt(match[1], 10);
            const id2 = parseInt(match[2], 10);
            if (id1 === incomingCaller.id || id2 === incomingCaller.id) {
                return null; // 交给聊天窗口显示
            }
        }
    }

    return (
        <VoiceCallUI
            callState={callState}
            caller={incomingCaller || { nickname: '对方' }}
            onAccept={acceptCall}
            onReject={rejectCall}
            onHangup={hangup}
            onDismiss={dismiss}
            callType={callType}
            remoteVideoMuted={remoteVideoMuted}
            isSwapped={isSwapped}
            onSwap={toggleSwap}
        />
    );
}

export default IncomingCallHandler;