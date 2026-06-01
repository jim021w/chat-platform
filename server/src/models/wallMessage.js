const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const WallMessage = sequelize.define('WallMessage', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    wallOwnerId: {      // 留言板所属用户（被留言者）
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    senderId: {         // 留言者
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    content: {
        type: DataTypes.TEXT,
        allowNull: false,
    },
});

module.exports = WallMessage;