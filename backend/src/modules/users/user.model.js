const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const bcrypt = require('bcryptjs');

const User = sequelize.define('User', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    fullName: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: {
            notEmpty: true
        }
    },
    phone: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: {
            notEmpty: true,
            is: /^[0-9+]{7,15}$/ // التحقق من صيغة أرقام الهواتف
        }
    },
    email: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
        validate: {
            isEmail: true
        }
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: {
            len: [6, 100]
        }
    },
    role: {
        type: DataTypes.ENUM('customer', 'store_owner', 'store_driver', 'admin'),
        defaultValue: 'customer'
    },
    parentStoreId: {
        type: DataTypes.UUID,
        allowNull: true
    },
    adminPreset: {
        type: DataTypes.STRING,
        allowNull: true
    },
    permissions: {
        type: DataTypes.JSON,
        allowNull: true,
        get() {
            const raw = this.getDataValue('permissions');
            if (typeof raw === 'string') {
                try {
                    const parsed = JSON.parse(raw);
                    return Array.isArray(parsed) ? parsed : null;
                } catch (_) {
                    return null;
                }
            }
            return raw;
        }
    },
    permissionsExpiresAt: {
        type: DataTypes.DATE,
        allowNull: true
    },
    scopedCityIds: {
        type: DataTypes.JSON,
        allowNull: true,
        get() {
            const raw = this.getDataValue('scopedCityIds');
            if (typeof raw === 'string') {
                try {
                    const parsed = JSON.parse(raw);
                    return Array.isArray(parsed) ? parsed : null;
                } catch (_) {
                    return null;
                }
            }
            return raw;
        }
    },
    scopedCategoryIds: {
        type: DataTypes.JSON,
        allowNull: true,
        get() {
            const raw = this.getDataValue('scopedCategoryIds');
            if (typeof raw === 'string') {
                try {
                    const parsed = JSON.parse(raw);
                    return Array.isArray(parsed) ? parsed : null;
                } catch (_) {
                    return null;
                }
            }
            return raw;
        }
    },
    avatar: {
        type: DataTypes.TEXT('long'),
        allowNull: true
    },
    city: {
        type: DataTypes.STRING,
        allowNull: true
    },
    area: {
        type: DataTypes.STRING,
        allowNull: true
    },
    addressDetails: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    status: {
        type: DataTypes.ENUM('active', 'blocked', 'pending'),
        defaultValue: 'active'
    },
    isPhoneVerified: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    fcmToken: {
        type: DataTypes.STRING,
        allowNull: true
    },
    passwordChangedAt: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, {
    tableName: 'users',
    indexes: [
        { fields: ['role'] },
        { fields: ['status'] },
        { fields: ['city'] }
    ],
    hooks: {
        beforeSave: async (user) => {
            if (user.changed('password')) {
                const salt = await bcrypt.genSalt(10);
                user.password = await bcrypt.hash(user.password, salt);
                if (!user.isNewRecord) {
                    user.passwordChangedAt = new Date(Date.now() - 1000);
                }
            }
        }
    },
    defaultScope: {
        attributes: { exclude: ['password'] } // إخفاء كلمة المرور افتراضياً عند جلب البيانات
    },
    scopes: {
        withPassword: {
            attributes: {} // لجلب كلمة المرور عند الحاجة (مثل تسجيل الدخول)
        }
    }
});

// دالة للتحقق من كلمة المرور
User.prototype.comparePassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

// دالة للتحقق مما إذا كان التوكن قد صدر قبل آخر تغيير لكلمة المرور
User.prototype.changedPasswordAfter = function (JWTTimestamp) {
    if (this.passwordChangedAt) {
        const changedTimestamp = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
        return JWTTimestamp < changedTimestamp;
    }
    return false;
};

module.exports = User;
