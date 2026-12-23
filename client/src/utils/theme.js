/**
 * Shared Tailwind class sets for the redesigned pages (single SBU-red accent, neutral grays,
 * 1px borders instead of shadows). Pass the page's darkMode flag.
 */
export const getTheme = (darkMode) => ({
    page: darkMode ? 'bg-gray-900 text-white' : 'bg-gray-50 text-gray-900',
    heading: darkMode ? 'text-white' : 'text-gray-900',
    body: darkMode ? 'text-gray-300' : 'text-gray-600',
    muted: darkMode ? 'text-gray-400' : 'text-gray-500',
    border: darkMode ? 'border-gray-700' : 'border-gray-200',
    divide: darkMode ? 'divide-gray-700' : 'divide-gray-200',
    surface: darkMode ? 'bg-gray-800' : 'bg-white',
    rowHover: darkMode ? 'hover:bg-gray-700/40' : 'hover:bg-gray-50',
    selectedRow: darkMode ? 'border-l-sbu bg-gray-700/40' : 'border-l-sbu bg-gray-50',
    label: `mb-1.5 block text-sm font-medium ${darkMode ? 'text-gray-200' : 'text-gray-800'}`,
    input: `w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sbu/40 disabled:opacity-60 ${darkMode
        ? 'bg-gray-900 text-white border-gray-600 [color-scheme:dark]'
        : 'bg-white text-gray-900 border-gray-300 [color-scheme:light]'}`,
    link: 'text-sm font-medium text-sbu hover:underline',
    action: `text-sm font-medium hover:underline ${darkMode ? 'text-gray-200' : 'text-gray-800'}`,
    dangerLink: 'text-sm font-medium text-red-600 hover:underline',
    pill: `inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium capitalize ${darkMode
        ? 'border-gray-700 text-gray-300'
        : 'border-gray-200 text-gray-600'}`,
    btn: {
        primary: 'rounded-md bg-sbu px-4 py-2 text-sm font-medium text-white hover:bg-sbu-dark disabled:cursor-not-allowed disabled:opacity-60',
        secondary: `rounded-md border px-4 py-2 text-sm font-medium disabled:opacity-60 ${darkMode
            ? 'border-gray-600 text-gray-200 hover:bg-gray-700'
            : 'border-gray-300 text-gray-800 hover:bg-gray-50'}`,
        danger: 'rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60',
    },
});
