import React from 'react';
import { Link } from 'react-router-dom';

const TEAM = ['Tahir Tuzun', 'Srinesh Ramesh', 'Andrew Moscheni', 'Anten Manuuel'];

const FEATURES = [
    { title: 'Find parking near a building', text: 'Pick where you’re going and see every lot nearby with walking distance, permits, and open spaces.' },
    { title: 'Reserve a space', text: 'Book a time window at a lot, pay by card or student account, and extend or cancel later.' },
    { title: 'Permits, citations, and billing', text: 'See your permits, pay citations, save vehicles and cards, and download receipts in one place.' },
    { title: 'Parking assistant', text: 'Ask the chatbot for the closest lots to a building or help with reservations and payments.' },
];

const OFFICIAL_LINKS = [
    { label: 'Mobility & Parking Services', href: 'https://www.stonybrook.edu/mobility-and-parking/' },
    { label: 'Official parking map', href: 'https://www.stonybrook.edu/mobility-and-parking/parking/parking-map.html' },
    { label: 'Student permits', href: 'https://www.stonybrook.edu/mobility-and-parking/parking/students.html' },
    { label: 'Faculty & staff permits', href: 'https://www.stonybrook.edu/mobility-and-parking/parking/faculty-staff.html' },
    { label: 'Visitor parking', href: 'https://www.stonybrook.edu/mobility-and-parking/parking/visitors.html' },
    { label: 'EV charging stations', href: 'https://www.stonybrook.edu/mobility-and-parking/transportation/sustainability/ev-stations.html' },
];

const AboutUs = ({ darkMode }) => {
    const t = {
        heading: darkMode ? 'text-white' : 'text-gray-900',
        body: darkMode ? 'text-gray-300' : 'text-gray-600',
        muted: darkMode ? 'text-gray-400' : 'text-gray-500',
        border: darkMode ? 'border-gray-700' : 'border-gray-200',
        divide: darkMode ? 'divide-gray-700' : 'divide-gray-200',
        surface: darkMode ? 'bg-gray-800' : 'bg-white',
        rowHover: darkMode ? 'hover:bg-gray-700/40' : 'hover:bg-gray-50',
    };

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-14">
            <header className="max-w-3xl">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sbu">About</p>
                <h1 className={`mt-3 text-3xl md:text-4xl font-semibold tracking-tight ${t.heading}`}>
                    A student-built parking app for Stony Brook.
                </h1>
                <p className={`mt-4 text-lg ${t.body}`}>
                    ParkWise helps students, faculty, staff, and visitors find a lot near
                    where they’re going, reserve a space, and keep track of permits and citations.
                </p>
            </header>

            <div className="mt-12 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-10 items-start">
                <div className="min-w-0 space-y-12">
                    <section>
                        <h2 className={`text-lg font-semibold ${t.heading}`}>What you can do</h2>
                        <dl className={`mt-4 grid sm:grid-cols-2 gap-px overflow-hidden rounded-md border ${t.border} ${darkMode ? 'bg-gray-700' : 'bg-gray-200'}`}>
                            {FEATURES.map(feature => (
                                <div key={feature.title} className={`p-5 ${t.surface}`}>
                                    <dt className={`font-medium ${t.heading}`}>{feature.title}</dt>
                                    <dd className={`mt-1 text-sm ${t.body}`}>{feature.text}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>

                    <section>
                        <h2 className={`text-lg font-semibold ${t.heading}`}>How it started</h2>
                        <div className={`mt-3 space-y-4 ${t.body}`}>
                            <p>
                                ParkWise began in January 2025 as the semester project for CSE 416 (Software Engineering) with
                                Professor Abid Malik. Our team, SBU11, set out to replace circling the lot with a quick look
                                at where to park and a reservation you can make before you leave.
                            </p>
                            <p>
                                Lot locations come from the official Mobility & Parking Services parking map, and building
                                locations from the campus map. SBU doesn’t publish lot capacities, so space counts in the app are
                                estimates based on each lot’s size.
                            </p>
                        </div>
                    </section>

                    <section>
                        <h2 className={`text-lg font-semibold ${t.heading}`}>Team SBU11</h2>
                        <ul className={`mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3`}>
                            {TEAM.map(name => (
                                <li key={name} className={`rounded-md border px-4 py-3 text-sm font-medium ${t.border} ${t.surface} ${t.heading}`}>
                                    {name}
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>

                <aside className="space-y-6 lg:sticky lg:top-20">
                    <div className={`rounded-md border border-l-4 border-l-sbu px-4 py-3 text-sm ${t.border} ${t.surface}`}>
                        <p className={`font-medium ${t.heading}`}>Not the official parking office</p>
                        <p className={`mt-1 ${t.body}`}>
                            ParkWise is a student project. Permits, citation appeals, and parking policy are handled by
                            Stony Brook’s Mobility & Parking Services.
                        </p>
                    </div>

                    <section>
                        <h2 className={`text-sm font-semibold uppercase tracking-wider ${t.muted}`}>Official resources</h2>
                        <ul className={`mt-2 divide-y rounded-md border ${t.border} ${t.divide} ${t.surface}`}>
                            {OFFICIAL_LINKS.map(link => (
                                <li key={link.href}>
                                    <a
                                        href={link.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`flex items-center justify-between px-4 py-2.5 text-sm ${t.heading} ${t.rowHover}`}
                                    >
                                        {link.label}
                                        <span className={t.muted} aria-hidden="true">↗</span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <p className={`text-sm ${t.body}`}>
                        Questions or ideas about the app?{' '}
                        <Link to="/contact-us" className="font-medium text-sbu hover:underline">Contact us</Link>.
                    </p>
                </aside>
            </div>
        </div>
    );
};

export default AboutUs;
