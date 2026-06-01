import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import TRTC from 'trtc-sdk-v5';
import { useSocket } from './SocketContext';
import api from '../api';

const TRTCContext = createContext(null);

export function TRTCProvider({ children }) {
    const socket = useSocket();
    const [callState, setCallState] = useState('idle'); // idle | calling | ringing | connected | ended
    const [incomingCaller, setIncomingCaller] = useState(null);
    const [remoteStream, setRemoteStream] = useState(null);
    const [callType, setCallType] = useState('audio'); // 'audio' | 'video'
    const [remoteVideoMuted, setRemoteVideoMuted] = useState(false);

    const trtcRef = useRef(null);
    const roomIdRef = useRef(null);
    const hasEndedRef = useRef(false);
    const activeTargetRef = useRef(null);
    const incomingCallTypeRef = useRef('audio'); // ★ 用于保存真实的来电类型，避免异步状态问题
    const [isSwapped, setIsSwapped] = useState(false);

    const toggleSwap = useCallback(async () => {
        const trtc = trtcRef.current;
        if (!trtc) return;

        const remoteInfo = remoteVideoInfoRef.current;
        if (!remoteInfo) return;

        // 互换容器引用
        const temp = localVideoContainerRef.current;
        localVideoContainerRef.current = remoteVideoContainerRef.current;
        remoteVideoContainerRef.current = temp;

        // 重新启动本地预览（使用新容器）
        try {
            await trtc.stopLocalVideo();
        } catch (e) { /* 忽略 */ }
        try {
            await trtc.startLocalVideo({ view: localVideoContainerRef.current });
        } catch (e) {
            console.error('[TRTC] 重新启动本地视频失败:', e);
        }

        // 重新启动远端视频（使用新容器）
        try {
            await trtc.stopRemoteVideo(remoteInfo);
        } catch (e) { /* 忽略 */ }
        try {
            await trtc.startRemoteVideo({
                ...remoteInfo,
                view: remoteVideoContainerRef.current,
            });
        } catch (e) {
            console.error('[TRTC] 重新启动远端视频失败:', e);
        }

        // 更新 UI 状态（用于按钮文字切换）
        setIsSwapped(prev => !prev);
    }, []);
    const localVideoContainerRef = useRef('local-video-container');
    const remoteVideoContainerRef = useRef('remote-video-container');
    const remoteVideoInfoRef = useRef(null); // { userId, streamType }
    // ========== 初始化全局唯一的 TRTC 实例 ==========
    useEffect(() => {
        const trtc = TRTC.create();
        trtcRef.current = trtc;

        trtc.on(TRTC.EVENT.REMOTE_USER_ENTER, ({ userId }) => {
            setCallState('connected');
        });

        trtc.on(TRTC.EVENT.REMOTE_AUDIO_AVAILABLE, ({ userId }) => {
            if (socket) {
                socket.emit('trtc_audio_status', {
                    status: 'audio_received',
                    fromUserId: userId,
                    roomId: roomIdRef.current,
                });
            }
        });

        // 远端视频可用时，自动播放远端视频
        trtc.on(TRTC.EVENT.REMOTE_VIDEO_AVAILABLE, ({ userId, streamType }) => {
            console.log('[TRTC] 远端视频可用，来自:', userId);
            remoteVideoInfoRef.current = { userId, streamType };
            trtc.startRemoteVideo({
                userId,
                streamType,
                view: remoteVideoContainerRef.current,   // ★ 使用动态容器
            }).catch((err) => {
                console.error('[TRTC] 播放远端视频失败:', err);
                setRemoteVideoMuted(true);
            });
        });

        trtc.on(TRTC.EVENT.REMOTE_USER_EXIT, ({ userId }) => {
            if (socket) {
                socket.emit('trtc_audio_status', {
                    status: 'remote_exit',
                    fromUserId: userId,
                    roomId: roomIdRef.current,
                });
            }
            cleanupCall();
            setCallState('ended');
        });

        trtc.on(TRTC.EVENT.KICKED_OUT, () => {
            cleanupCall();
            setCallState('ended');
        });

        trtc.on(TRTC.EVENT.ERROR, (error) => {
            console.error('[TRTC] 错误:', error);
            cleanupCall();
            setCallState('ended');
        });

        trtc.on(TRTC.EVENT.AUTOPLAY_FAILED, (event) => {
            console.warn('[TRTC] 自动播放失败:', event.reason);
        });

        return () => {
            const t = trtcRef.current;
            (async () => {
                try { await t.stopLocalAudio(); } catch (e) { }
                try { await t.stopLocalVideo(); } catch (e) { }
                try { await t.exitRoom(); } catch (e) { }
                t.destroy();
            })();
        };
    }, []);

    // ========== 清理资源 ==========
    const cleanupCall = useCallback(async () => {
        if (hasEndedRef.current) return;
        localVideoContainerRef.current = 'local-video-container';
        remoteVideoContainerRef.current = 'remote-video-container';
        setIsSwapped(false);
        hasEndedRef.current = true;
        const trtc = trtcRef.current;
        if (trtc) {
            try { await trtc.stopLocalAudio(); } catch (e) { }
            try { await trtc.stopLocalVideo(); } catch (e) { }
            try { await trtc.exitRoom(); } catch (e) { }
        }
        setRemoteStream(null);
        roomIdRef.current = null;
        activeTargetRef.current = null;
        incomingCallTypeRef.current = 'audio';
        setCallType('audio');
        setRemoteVideoMuted(false);
    }, []);

    const dismiss = useCallback(() => {
        setCallState('idle');
        setIncomingCaller(null);
        hasEndedRef.current = false;
    }, []);

    // ========== 发起通话 ==========
    const startCall = useCallback(async (targetUserId, callerInfo, isVideo = false) => {
        if (!socket || !targetUserId) return;
        if (callState !== 'idle') return;

        const videoCall = isVideo;          // 局部变量，立即可用
        setCallType(isVideo ? 'video' : 'audio');

        try {
            setCallState('calling');
            hasEndedRef.current = false;
            activeTargetRef.current = targetUserId;

            try { await trtcRef.current.exitRoom(); } catch (e) { }
            const { data } = await api.get('/trtc/credentials');
            const { sdkAppId, userId, userSig, roomId } = data;
            roomIdRef.current = roomId;

            await trtcRef.current.enterRoom({
                sdkAppId: Number(sdkAppId),
                userId: String(userId),
                userSig,
                roomId: Number(roomId),
            });

            // 启动音频
            try { await trtcRef.current.stopLocalAudio(); } catch (e) { }
            await trtcRef.current.startLocalAudio();

            // 启动视频（仅视频通话时）
            if (videoCall) {
                try { await trtcRef.current.stopLocalVideo(); } catch (e) { }
                try {
                    await trtcRef.current.startLocalVideo({ view: localVideoContainerRef.current });
                } catch (videoErr) {
                    /*
                    if (videoErr.code === 5300) {
                        console.warn('[TRTC] 摄像头被占用，自动降级为语音通话');
                        alert('您的摄像头被占用，已自动降级为语音通话');
                        setCallType('audio');
                    } else {
                        throw videoErr;
                    }*/
                }
            }

            // 发送信令时使用局部变量，确保 callType 正确
            socket.emit('trtc_call_offer', {
                toUserId: targetUserId,
                roomId: Number(roomId),
                callerInfo,
                callType: videoCall ? 'video' : 'audio',
            });
        } catch (err) {
            console.error('[TRTC] 发起失败:', err);
            cleanupCall();
            setCallState('idle');
        }
    }, [socket, callState, cleanupCall]);

    // ========== 接听通话 ==========
    const acceptCall = useCallback(async () => {
        const roomId = roomIdRef.current;
        if (!roomId || !socket) return;
        try {
            hasEndedRef.current = false;
            try { await trtcRef.current.exitRoom(); } catch (e) { }
            const { data } = await api.get('/trtc/credentials');
            const { sdkAppId, userId, userSig } = data;
            await trtcRef.current.enterRoom({
                sdkAppId: Number(sdkAppId),
                userId: String(userId),
                userSig,
                roomId: Number(roomId),
            });

            // 启动音频
            try { await trtcRef.current.stopLocalAudio(); } catch (e) { }
            await trtcRef.current.startLocalAudio();

            // ★ 使用 ref 读取来电类型，避免异步状态延迟
            const currentCallType = incomingCallTypeRef.current;

            if (currentCallType === 'video') {
                try { await trtcRef.current.stopLocalVideo(); } catch (e) { }
                try {
                    await trtcRef.current.startLocalVideo({ view: 'local-video-container' });
                } catch (videoErr) {
                    /*
                    if (videoErr.code === 5300) {
                        console.warn('[TRTC] 摄像头被占用，自动降级为语音通话');
                        alert('摄像头被占用，已自动降级为语音通话');
                        setCallType('audio');
                    } else {
                        throw videoErr;
                    }*/
                }
            }

            socket.emit('trtc_call_answer', {
                toUserId: incomingCaller?.id,
                roomId: Number(roomId),
            });
            setCallState('connected');
        } catch (err) {
            console.error('[TRTC] 接听失败:', err);
            cleanupCall();
            setCallState('ended');
        }
    }, [socket, incomingCaller, cleanupCall]); // 注意：移除了 callType 依赖

    // ========== 挂断 / 拒绝 ==========
    const hangup = useCallback(() => {
        if (socket) {
            const target = activeTargetRef.current || incomingCaller?.id;
            if (target) socket.emit('trtc_call_hangup', { toUserId: target });
        }
        cleanupCall();
        setCallState('ended');
    }, [socket, incomingCaller, cleanupCall]);

    const rejectCall = hangup;

    // ========== 信令事件监听 ==========
    useEffect(() => {
        if (!socket) return;

        const handleIncoming = (data) => {
            const { roomId, callerInfo, callType: incomingType } = data;
            if (callState !== 'idle') {
                socket.emit('trtc_call_hangup', { toUserId: callerInfo.id });
                return;
            }
            const type = incomingType || 'audio';
            setCallType(type);
            incomingCallTypeRef.current = type;
            // ★ 将类型附加到 callerInfo 中，供 UI 直接使用
            setIncomingCaller({ ...callerInfo, callType: type });
            roomIdRef.current = roomId;
            setCallState('ringing');
        };

        const handleAnswer = () => setCallState('connected');
        const handleHangup = () => {
            if (callState !== 'idle') {
                cleanupCall();
                setCallState('ended');
            }
        };

        socket.on('trtc_call_incoming', handleIncoming);
        socket.on('trtc_call_answer', handleAnswer);
        socket.on('trtc_call_hangup', handleHangup);

        return () => {
            socket.off('trtc_call_incoming', handleIncoming);
            socket.off('trtc_call_answer', handleAnswer);
            socket.off('trtc_call_hangup', handleHangup);
        };
    }, [socket, callState, cleanupCall]);

    const value = {
        callState,
        callType,
        incomingCaller,
        remoteStream,
        remoteVideoMuted,
        startCall,
        acceptCall,
        hangup,
        rejectCall,
        dismiss,
        isSwapped,
        toggleSwap,
    };

    return <TRTCContext.Provider value={value}>{children}</TRTCContext.Provider>;
}

export function useTRTCGlobal() {
    return useContext(TRTCContext);
}