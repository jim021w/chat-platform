// server/src/services/trtcService.js
'use strict';

const crypto = require('crypto');
const zlib = require('zlib');

/* ============================================================
 * 以下为官方 TLSSigAPIv2.js 核心代码（与用户提供的一致）
 * ============================================================ */
var base64url = {};
var newBuffer = function (fill, encoding) {
    return Buffer.from ? Buffer.from(fill, encoding) : new Buffer(fill, encoding);
};

base64url.unescape = function unescape(str) {
    return (str + Array(5 - str.length % 4))
        .replace(/_/g, '=')
        .replace(/\-/g, '/')
        .replace(/\*/g, '+');
};

base64url.escape = function escape(str) {
    return str.replace(/\+/g, '*')
        .replace(/\//g, '-')
        .replace(/=/g, '_');
};

function base64encode(str) {
    return newBuffer(str).toString('base64');
}

var Api = function (sdkappid, key) {
    this.sdkappid = sdkappid;
    this.key = key;
};

Api.prototype._hmacsha256 = function (identifier, currTime, expire, base64UserBuf) {
    var contentToBeSigned = "TLS.identifier:" + identifier + "\n";
    contentToBeSigned += "TLS.sdkappid:" + this.sdkappid + "\n";
    contentToBeSigned += "TLS.time:" + currTime + "\n";
    contentToBeSigned += "TLS.expire:" + expire + "\n";
    if (null != base64UserBuf) {
        contentToBeSigned += "TLS.userbuf:" + base64UserBuf + "\n";
    }
    const hmac = crypto.createHmac("sha256", this.key);
    return hmac.update(contentToBeSigned).digest('base64');
};

Api.prototype.genSig = function (userid, expire, userBuf) {
    var currTime = Math.floor(Date.now() / 1000);
    var sigDoc = {
        'TLS.ver': "2.0",
        'TLS.identifier': "" + userid,
        'TLS.sdkappid': Number(this.sdkappid),
        'TLS.time': Number(currTime),
        'TLS.expire': Number(expire)
    };
    var sig = '';
    if (null != userBuf) {
        var base64UserBuf = base64encode(userBuf);
        sigDoc['TLS.userbuf'] = base64UserBuf;
        sig = this._hmacsha256(userid, currTime, expire, base64UserBuf);
    } else {
        sig = this._hmacsha256(userid, currTime, expire, null);
    }
    sigDoc['TLS.sig'] = sig;
    var compressed = zlib.deflateSync(newBuffer(JSON.stringify(sigDoc))).toString('base64');
    return base64url.escape(compressed);
};

Api.prototype.genUserSig = function (userid, expire) {
    return this.genSig(userid, expire, null);
};
/* ============================================================
 * 官方 TLSSigAPIv2 核心代码结束
 * ============================================================ */

// 业务层封装：generateUserSig 用于生成 TRTC 所需签名
function generateUserSig(userId) {
    const TRTC_APP_ID = "1600141304";
    const TRTC_SECRET_KEY = "3e83e3a0afe223215efbadcb745611fe1605a5938d754854f80656818428d9c7";

    if (!TRTC_APP_ID || !TRTC_SECRET_KEY) {
        throw new Error('TRTC APPID or SecretKey not configured.');
    }

    const api = new Api(parseInt(TRTC_APP_ID, 10), TRTC_SECRET_KEY);
    const EXPIRETIME = 86400 * 7; // 7 天有效期
    const userSig = api.genUserSig(String(userId), EXPIRETIME);
    return userSig;
}

module.exports = { generateUserSig };