// MongoDB treats keys that start with "$" as commands. Without this check, someone could
// send { "token": { "$ne": null } } to match a record without knowing its real token.
const hasOperator = (value) => {
    if (!value || typeof value !== 'object') return false;
    return Object.keys(value).some((key) => key.startsWith('$') || hasOperator(value[key]));
};

const rejectOperators = (req, res, next) => {
    if (hasOperator(req.body) || hasOperator(req.query)) {
        return res.status(400).json({ message: 'Invalid request' });
    }
    next();
};

module.exports = rejectOperators;
