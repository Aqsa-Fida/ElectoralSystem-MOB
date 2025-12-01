const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();

export const SOCIETY_POSITIONS = [
    'President',
    'Vice president', // Match your candidate data structure!
    'Secretary',
    'General Secretary',
    'Treasurer',
];

