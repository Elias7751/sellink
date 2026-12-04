const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const PaymentMethod = sequelize.define('PaymentMethod', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    nameAr: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: {
            notEmpty: true
        }
    },
    nameEn: {
        type: DataTypes.STRING,
        allowNull: true
    },
    type: {
        type: DataTypes.ENUM('cash_on_delivery', 'wallet', 'bank_transfer'),
        defaultValue: 'wallet'
    },
    accountNumber: {
        type: DataTypes.STRING,
        allowNull: true
    },
    accountName: {
        type: DataTypes.STRING,
        allowNull: true
    },
    instructions: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    logo: {
        type: DataTypes.TEXT('long'),
        allowNull: true
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    sortOrder: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    }
}, {
    tableName: 'payment_methods'
});

module.exports = PaymentMethod;
