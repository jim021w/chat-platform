const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const UserSticker = sequelize.define('UserSticker', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    url: {
        type: DataTypes.STRING(500),
        allowNull: false,
    },
});

module.exports = UserSticker;