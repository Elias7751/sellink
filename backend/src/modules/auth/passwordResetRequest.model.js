const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const User = require('../users/user.model');

const PasswordResetRequest = sequelize.define('PasswordResetRequest', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    userId: {
        type: DataTypes.UUID,
        allowNull: false,
        references: {
            model: 'users',
            key: 'id'
        }
    },
    phone: {
        type: DataTypes.STRING,
        allowNull: false
    },
    fullName: {
        type: DataTypes.STRING,
        allowNull: false
    },
    userRole: {
        type: DataTypes.STRING,
        defaultValue: 'customer'
    },
    status: {
        type: DataTypes.ENUM('pending', 'resolved', 'dismissed'),
        defaultValue: 'pending'
    },
    adminNote: {
        type: DataTypes.STRING,
        allowNull: true
    },
    resolvedBy: {
        type: DataTypes.UUID,
        allowNull: true
    },
    resolvedAt: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, {
    tableName: 'password_reset_requests',
    indexes: [
        { fields: ['status'] },
        { fields: ['user_id'] }
    ]
});

User.hasMany(PasswordResetRequest, { foreignKey: 'userId', as: 'passwordResetRequests', onDelete: 'CASCADE' });
PasswordResetRequest.belongsTo(User, { foreignKey: 'userId', as: 'user' });

module.exports = PasswordResetRequest;
