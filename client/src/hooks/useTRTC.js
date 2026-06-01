import { useCallback } from 'react';
import { useTRTCGlobal } from '../context/TRTCContext';
import { useAuth } from '../context/AuthContext';

export function useTRTC(targetUserId) {
    const {
        callState, callType, incomingCaller, remoteStream,
        startCall: globalStart, acceptCall: globalAccept,
        hangup, rejectCall, dismiss, remoteVideoMuted, isSwapped, toggleSwap,
    } = useTRTCGlobal();
    const { user } = useAuth();

    // 语音通话（原有）
    const startAudioCall = useCallback(async () => {
        if (!targetUserId) return;
        const callerInfo = { id: user.id, nickname: user.nickname, avatar: user.avatar };
        await globalStart(targetUserId, callerInfo, false); // isVideo = false
    }, [targetUserId, user, globalStart]);

    // ★ 视频通话（新增）
    const startVideoCall = useCallback(async () => {
        if (!targetUserId) return;
        const callerInfo = { id: user.id, nickname: user.nickname, avatar: user.avatar };
        await globalStart(targetUserId, callerInfo, true); // isVideo = true
    }, [targetUserId, user, globalStart]);

    // 判断当前来电是否针对自己
    const isIncomingForMe = callState === 'ringing' && incomingCaller?.id === targetUserId;

    return {
        callState: isIncomingForMe ? 'ringing' : callState,
        callType,
        remoteStream,
        remoteVideoMuted,
        incomingCaller: isIncomingForMe ? incomingCaller : null,
        startCall: startAudioCall,     // 语音（保持向后兼容）
        startVideoCall,                // 视频
        acceptCall: globalAccept,
        rejectCall,
        hangup,
        dismiss,
        isSwapped,
        toggleSwap,
    };
}