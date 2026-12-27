const express = require('express');
const router = express.Router();

// Accounts are managed by faculty only. A coordinator who could change roles or reset
// passwords could make themselves faculty.
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { authenticate, authorize } = require('../middleware/auth');
const { generatePassword, isOneAddress, sendPasswordResetEmail, sendStaffWelcomeEmail } = require('../services/emailService');

// Get all users (Faculty only)
router.get('/', authenticate, authorize('faculty'), async (req, res) => {
    try {
        const { role } = req.query;
        let query = {};
        if (role) query.role = role;

        const users = await User.find(query)
            .populate('registeredEvents')
            .sort({ createdAt: -1 });

        res.json(users);
    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create a faculty or coordinator account and email them their sign-in details (faculty only)
router.post('/staff', authenticate, authorize('faculty'), async (req, res) => {
    try {
        const text = (value) => (typeof value === 'string' ? value.trim() : '');
        const name = text(req.body.name);
        const email = text(req.body.email).toLowerCase();
        const department = text(req.body.department);
        const { role } = req.body;

        if (!['faculty', 'coordinator'].includes(role)) {
            return res.status(400).json({ error: 'Please choose faculty or coordinator.' });
        }
        if (!name || name.length > 100 || department.length > 100) {
            return res.status(400).json({ error: 'Please enter a name (at most 100 characters).' });
        }
        if (email.length > 200 || !isOneAddress(email)) {
            return res.status(400).json({ error: 'Please enter a valid email address.' });
        }

        const password = generatePassword();
        let user;
        try {
            user = await User.create({
                name, email, department, role, password,
                college: 'CHARUSAT',
                mustChangePassword: true,   // they choose their own at the first sign-in
                verificationStatus: 'approved',
                paymentStatus: 'completed',
                verifiedAt: new Date(),
                verifiedBy: req.user._id,
            });
        } catch (error) {
            if (error.code === 11000) return res.status(409).json({ error: 'That email already has an account.' });
            throw error;
        }

        const emailSent = await sendStaffWelcomeEmail(user, password).catch(() => false);
        console.log(`👤 ${role} account created for ${email} by ${req.user.email} — email sent: ${emailSent}`);
        // The password is shown on screen only when the email could not deliver it
        res.status(201).json({ user, emailSent, ...(emailSent ? {} : { password }) });
    } catch (error) {
        console.error('Create staff account error:', error);
        res.status(500).json({ error: 'Could not create the account' });
    }
});

// Get single user (faculty, or your own account)
router.get('/:id', authenticate, async (req, res) => {
    try {
        if (req.user.role !== 'faculty' && String(req.user._id) !== req.params.id) {
            return res.status(403).json({ error: 'Access denied' });
        }
        const user = await User.findById(req.params.id).populate('registeredEvents');
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(user);
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update user (Faculty only)
router.put('/:id', authenticate, authorize('faculty'), async (req, res) => {
    try {
        const updates = req.body;
        delete updates.password; // Don't allow password update through this route

        const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true });
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(user);
    } catch (error) {
        console.error('Update user error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete user (Faculty only)
router.delete('/:id', authenticate, authorize('faculty'), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        if (user.role === 'faculty') {
            return res.status(403).json({ error: 'Cannot delete faculty users' });
        }

        await Registration.deleteMany({ user: req.params.id });
        await User.findByIdAndDelete(req.params.id);

        console.log(`🗑️ User deleted: ${user.name} (${user.email})`);
        res.json({ success: true, message: 'User deleted successfully' });
    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Reset user password (Faculty only)
router.post('/:id/reset-password', authenticate, authorize('faculty'), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const newPassword = generatePassword();
        user.password = newPassword;
        user.mustChangePassword = true;

        // Reset password expiration date
        if (user.passwordRotationDays > 0) {
            user.passwordChangedAt = new Date();
            const expiryDate = new Date();
            expiryDate.setDate(expiryDate.getDate() + user.passwordRotationDays);
            user.passwordExpiresAt = expiryDate;
        }

        await user.save();

        // Await email so we can report success/failure in response
        let emailSent = false;
        try {
            emailSent = await sendPasswordResetEmail(user, newPassword);
        } catch (emailError) {
            console.error('Password reset email failed:', emailError);
        }

        console.log(`🔐 Password reset for: ${user.name} (${user.email}) — email sent: ${emailSent}`);
        res.json({
            success: true,
            message: 'Password reset successfully',
            newPassword,
            emailSent
        });
    } catch (error) {
        console.error('Password reset error:', error);
        res.status(500).json({ error: 'Password reset failed' });
    }
});

// Change user role (Faculty only)
router.patch('/:id/role', authenticate, authorize('faculty'), async (req, res) => {
    try {
        const { role } = req.body;

        if (!['participant', 'coordinator', 'faculty'].includes(role)) {
            return res.status(400).json({ error: 'Invalid role' });
        }

        const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true });
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        console.log(`👤 Role changed for ${user.email}: ${role}`);
        res.json(user);
    } catch (error) {
        console.error('Change role error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update password rotation settings for a user (Faculty only)
router.patch('/:id/password-rotation', authenticate, authorize('faculty'), async (req, res) => {
    try {
        const { passwordRotationDays } = req.body;

        if (passwordRotationDays === undefined || passwordRotationDays < 0) {
            return res.status(400).json({ error: 'Invalid password rotation days. Must be 0 or greater.' });
        }

        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        user.passwordRotationDays = passwordRotationDays;

        // If enabling rotation and no expiry date exists, set it
        if (passwordRotationDays > 0 && !user.passwordExpiresAt) {
            const expiryDate = new Date();
            expiryDate.setDate(expiryDate.getDate() + passwordRotationDays);
            user.passwordExpiresAt = expiryDate;
            user.passwordChangedAt = user.passwordChangedAt || new Date();
        }

        // If disabling rotation (0 days), clear expiry date
        if (passwordRotationDays === 0) {
            user.passwordExpiresAt = null;
        }

        await user.save();

        res.json({
            success: true,
            message: `Password rotation ${passwordRotationDays > 0 ? 'enabled' : 'disabled'} successfully`,
            user: user.toJSON()
        });
    } catch (error) {
        console.error('Update password rotation error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
