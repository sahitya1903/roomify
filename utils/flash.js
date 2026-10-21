// Minimal flash messages (replaces the unmaintained connect-flash, same API):
//   req.flash('error', 'Oops')  -> stores a message in the session
//   req.flash('error')          -> returns stored messages and removes them
// Passport's `failureFlash` uses the same calls.
module.exports = function flash() {
    return (req, res, next) => {
        req.flash = (type, message) => {
            const store = req.session.flash;
            if (message === undefined) {
                // reading never creates session data, so visitors without messages get no session write
                if (!store || !store[type]) return [];
                const messages = store[type];
                delete store[type];
                if (Object.keys(store).length === 0) delete req.session.flash;
                return messages;
            }
            req.session.flash ??= {};
            const list = (req.session.flash[type] ??= []);
            list.push(...(Array.isArray(message) ? message : [message]));
            return list.length;
        };
        next();
    };
};
