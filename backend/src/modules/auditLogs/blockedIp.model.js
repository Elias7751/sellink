const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const BlockedIp = sequelize.define('BlockedIp', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    ipAddress: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    reason: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: 'نشاط مشبوه'
    },
    blockedBy: {
        type: DataTypes.UUID,
        allowNull: true
    }
}, {
    tableName: 'blocked_ips',
    updatedAt: false
});

module.exports = BlockedIp;
