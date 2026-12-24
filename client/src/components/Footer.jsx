import React from 'react';
import { Link } from 'react-router-dom';

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/find-parking', label: 'Find Parking' },
  { to: '/about-us', label: 'About Us' },
  { to: '/contact-us', label: 'Contact Us' },
];

const Footer = ({ darkMode }) => {
  const heading = `text-xs font-semibold uppercase tracking-wider ${darkMode ? 'text-gray-400' : 'text-gray-500'}`;
  const text = `text-sm ${darkMode ? 'text-gray-300' : 'text-gray-600'}`;
  const link = `text-sm transition-colors ${darkMode ? 'text-gray-300 hover:text-white' : 'text-gray-600 hover:text-gray-900'}`;

  return (
    <footer className={`border-t ${darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_1.5fr] gap-8">
          <div>
            <p className={`font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
              Park<span className="text-sbu">Wise</span>
            </p>
            <p className={`mt-2 max-w-sm ${text}`}>
              Parking reservations, permits, and citations for the Stony Brook University community.
            </p>
          </div>

          <nav aria-label="Footer">
            <p className={heading}>Pages</p>
            <ul className="mt-3 space-y-2">
              {LINKS.map(({ to, label }) => (
                <li key={to}><Link to={to} className={link}>{label}</Link></li>
              ))}
            </ul>
          </nav>

          <div>
            <p className={heading}>Mobility & Parking Services</p>
            <address className={`mt-3 space-y-2 not-italic ${text}`}>
              <p>Innovation & Discovery Center, Suite 102</p>
              <p><a href="tel:+16316326277" className={link}>631-632-MAPS (6277)</a></p>
              <p><a href="mailto:parking@stonybrook.edu" className={link}>parking@stonybrook.edu</a></p>
            </address>
          </div>
        </div>

        <p className={`mt-10 pt-6 border-t text-xs ${darkMode ? 'border-gray-800 text-gray-500' : 'border-gray-200 text-gray-500'}`}>
          &copy; {new Date().getFullYear()} ParkWise · Parking for Stony Brook University
        </p>
      </div>
    </footer>
  );
};

export default Footer;
