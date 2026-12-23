import React, { useEffect, useId } from 'react';
import { FaTimes } from 'react-icons/fa';

/**
 * Dialog shell shared by dashboard pop-ups: title bar, scrollable body, and an optional footer of actions.
 * Closes on Escape or a click on the backdrop.
 */
const Modal = ({ title, onClose, darkMode, children, footer, size = 'md' }) => {
    const titleId = useId();

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    const border = darkMode ? 'border-gray-700' : 'border-gray-200';

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center overflow-y-auto bg-black/50 p-4"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                onClick={(event) => event.stopPropagation()}
                className={`my-auto w-full ${size === 'lg' ? 'max-w-2xl' : 'max-w-md'} rounded-md border shadow-xl ${border} ${darkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'}`}
            >
                <div className={`flex items-center justify-between gap-4 border-b px-5 py-3.5 ${border}`}>
                    <h2 id={titleId} className="text-base font-semibold">{title}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className={`rounded p-1 ${darkMode ? 'text-gray-400 hover:bg-gray-700' : 'text-gray-500 hover:bg-gray-100'}`}
                    >
                        <FaTimes className="size-3.5" />
                    </button>
                </div>
                <div className="px-5 py-4">{children}</div>
                {footer && (
                    <div className={`flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t px-5 py-3 ${border}`}>
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Modal;
