import React, { useState } from 'react';
import { ContactService, AuthService } from '../utils/api';

// Official Mobility & Parking Services contact, from stonybrook.edu/commcms/mobility-and-parking/contact.php
const PARKING_OFFICE = {
    location: 'Innovation & Discovery Center, Suite 102',
    phone: '631-632-MAPS (6277)',
    phoneHref: 'tel:+16316326277',
    email: 'parking@stonybrook.edu',
    hours: 'Monday–Friday, 8:30 AM – 4:00 PM',
};

const TRANSIT = { phone: '(631) 632-3741', phoneHref: 'tel:+16316323741', email: 'transportation@stonybrook.edu' };

const REQUIRED = ['firstName', 'lastName', 'email', 'subject', 'message'];

const validateField = (name, value = '') => {
    const trimmed = value.trim();
    switch (name) {
        case 'firstName': return trimmed ? '' : 'Enter your first name.';
        case 'lastName': return trimmed ? '' : 'Enter your last name.';
        case 'email':
            if (!trimmed) return 'Enter your email.';
            return /\S+@\S+\.\S+/.test(trimmed) ? '' : 'Enter a valid email address.';
        case 'subject': return trimmed ? '' : 'Add a subject.';
        case 'message':
            if (!trimmed) return 'Write a message.';
            return trimmed.length < 10 ? 'Messages need at least 10 characters.' : '';
        default: return '';
    }
};

const ContactUs = ({ darkMode }) => {
    const currentUser = AuthService.getCurrentUser();
    const blankForm = {
        firstName: currentUser?.firstName || '',
        lastName: currentUser?.lastName || '',
        email: currentUser?.email || '',
        phone: '',
        subject: '',
        message: ''
    };

    const [formData, setFormData] = useState(blankForm);
    const [touched, setTouched] = useState({});
    const [submitted, setSubmitted] = useState(false);
    const [formStatus, setFormStatus] = useState('idle'); // idle, sending, success, error

    const errors = REQUIRED.reduce((all, field) => {
        const error = validateField(field, formData[field]);
        return error ? { ...all, [field]: error } : all;
    }, {});
    const visibleError = (field) => (touched[field] || submitted) ? errors[field] : '';

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        if (formStatus !== 'idle' && formStatus !== 'sending') setFormStatus('idle');
    };

    const handleBlur = (e) => setTouched(prev => ({ ...prev, [e.target.name]: true }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitted(true);

        if (Object.keys(errors).length > 0) {
            document.getElementById(`contact-${Object.keys(errors)[0]}`)?.focus();
            return;
        }

        setFormStatus('sending');
        try {
            const result = await ContactService.submitContactForm(formData);
            if (result.success) {
                setFormStatus('success');
                setFormData(blankForm);
                setTouched({});
                setSubmitted(false);
            } else {
                console.error('Form submission failed:', result.error);
                setFormStatus('error');
            }
        } catch (error) {
            console.error('Error submitting form:', error);
            setFormStatus('error');
        }
    };

    const t = {
        heading: darkMode ? 'text-white' : 'text-gray-900',
        body: darkMode ? 'text-gray-300' : 'text-gray-600',
        muted: darkMode ? 'text-gray-400' : 'text-gray-500',
        border: darkMode ? 'border-gray-700' : 'border-gray-200',
        surface: darkMode ? 'bg-gray-800' : 'bg-white',
        label: `mb-1.5 block text-sm font-medium ${darkMode ? 'text-gray-200' : 'text-gray-800'}`,
    };
    const inputClass = (field) => `w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sbu/40 ${darkMode
        ? 'bg-gray-900 text-white border-gray-600'
        : 'bg-white text-gray-900 border-gray-300'
        } ${visibleError(field) ? 'border-red-500' : ''}`;

    const field = (name, label, { type = 'text', optional = false, autoComplete } = {}) => (
        <div>
            <label htmlFor={`contact-${name}`} className={t.label}>
                {label}
                {optional && <span className={`ml-1 font-normal ${t.muted}`}>(optional)</span>}
            </label>
            <input
                id={`contact-${name}`}
                name={name}
                type={type}
                value={formData[name]}
                onChange={handleInputChange}
                onBlur={handleBlur}
                autoComplete={autoComplete}
                aria-invalid={!!visibleError(name)}
                aria-describedby={visibleError(name) ? `contact-${name}-error` : undefined}
                className={inputClass(name)}
            />
            {visibleError(name) && <p id={`contact-${name}-error`} className="mt-1 text-sm text-red-600">{visibleError(name)}</p>}
        </div>
    );

    const contactRows = [
        ['Office', PARKING_OFFICE.location],
        ['Phone', <a href={PARKING_OFFICE.phoneHref} className="hover:underline">{PARKING_OFFICE.phone}</a>],
        ['Email', <a href={`mailto:${PARKING_OFFICE.email}`} className="hover:underline">{PARKING_OFFICE.email}</a>],
        ['Hours', PARKING_OFFICE.hours],
    ];

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-14">
            <header className="max-w-3xl">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sbu">Contact</p>
                <h1 className={`mt-3 text-3xl md:text-4xl font-semibold tracking-tight ${t.heading}`}>Get in touch</h1>
                <p className={`mt-4 text-lg ${t.body}`}>
                    Send the ParkWise team a question about the app, report a problem, or share an idea.
                    For permits, citation appeals, and other official parking matters, contact Mobility & Parking Services directly.
                </p>
            </header>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-10 items-start">
                <section className="min-w-0">
                    <h2 className={`text-lg font-semibold ${t.heading}`}>Message the ParkWise team</h2>

                    {formStatus === 'success' && (
                        <div className={`mt-4 rounded-md border border-l-4 border-l-sbu px-4 py-3 ${t.border} ${t.surface}`} role="status">
                            <p className={`font-medium ${t.heading}`}>Message sent</p>
                            <p className={`text-sm ${t.body}`}>Thanks — we usually reply within 1–2 business days.</p>
                        </div>
                    )}
                    {formStatus === 'error' && (
                        <div className="mt-4 rounded-md border border-red-300 px-4 py-3" role="alert">
                            <p className="font-medium text-red-600">Your message didn’t send</p>
                            <p className={`text-sm ${t.body}`}>Please try again in a moment.</p>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} noValidate className={`mt-4 rounded-md border p-5 ${t.border} ${t.surface}`}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {field('firstName', 'First name', { autoComplete: 'given-name' })}
                            {field('lastName', 'Last name', { autoComplete: 'family-name' })}
                            {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
                            {field('phone', 'Phone', { type: 'tel', optional: true, autoComplete: 'tel' })}
                        </div>
                        <div className="mt-4">{field('subject', 'Subject')}</div>
                        <div className="mt-4">
                            <label htmlFor="contact-message" className={t.label}>Message</label>
                            <textarea
                                id="contact-message"
                                name="message"
                                rows={6}
                                value={formData.message}
                                onChange={handleInputChange}
                                onBlur={handleBlur}
                                aria-invalid={!!visibleError('message')}
                                aria-describedby={visibleError('message') ? 'contact-message-error' : undefined}
                                className={inputClass('message')}
                            />
                            {visibleError('message') && <p id="contact-message-error" className="mt-1 text-sm text-red-600">{visibleError('message')}</p>}
                        </div>
                        <div className="mt-5 flex items-center justify-end gap-4">
                            <p className={`mr-auto text-xs ${t.muted}`}>We reply within 1–2 business days.</p>
                            <button
                                type="submit"
                                disabled={formStatus === 'sending'}
                                className="rounded-md bg-sbu px-5 py-2.5 text-sm font-medium text-white hover:bg-sbu-dark disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {formStatus === 'sending' ? 'Sending…' : 'Send message'}
                            </button>
                        </div>
                    </form>
                </section>

                <aside className="space-y-6">
                    <section className={`rounded-md border ${t.border} ${t.surface}`}>
                        <div className={`border-b px-4 py-3 ${t.border}`}>
                            <h2 className={`font-semibold ${t.heading}`}>Mobility & Parking Services</h2>
                            <p className={`text-xs ${t.muted}`}>Official SBU office for permits, citations, and appeals</p>
                        </div>
                        <dl className="space-y-2 px-4 py-3 text-sm">
                            {contactRows.map(([label, value]) => (
                                <div key={label} className="grid grid-cols-[64px_1fr] gap-3">
                                    <dt className={t.muted}>{label}</dt>
                                    <dd className={t.heading}>{value}</dd>
                                </div>
                            ))}
                        </dl>
                        <div className={`flex gap-4 border-t px-4 py-3 text-sm ${t.border}`}>
                            <a
                                href="https://www.google.com/maps/search/?api=1&query=Innovation+and+Discovery+Center+Stony+Brook+NY"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-sbu hover:underline"
                            >
                                Directions ↗
                            </a>
                            <a
                                href="https://www.stonybrook.edu/commcms/mobility-and-parking/contact.php"
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`hover:underline ${t.body}`}
                            >
                                Official contact page ↗
                            </a>
                        </div>
                    </section>

                    <section className={`rounded-md border px-4 py-3 text-sm ${t.border} ${t.surface}`}>
                        <h2 className={`font-semibold ${t.heading}`}>SBU Transit</h2>
                        <p className={`mt-1 ${t.body}`}>Shuttle and bus questions</p>
                        <p className={`mt-2 ${t.heading}`}>
                            <a href={TRANSIT.phoneHref} className="hover:underline">{TRANSIT.phone}</a>
                            {' · '}
                            <a href={`mailto:${TRANSIT.email}`} className="hover:underline">{TRANSIT.email}</a>
                        </p>
                    </section>

                    <p className={`text-xs ${t.muted}`}>
                        For emergencies on campus, call University Police at 911 or (631) 632-3333.
                    </p>
                </aside>
            </div>
        </div>
    );
};

export default ContactUs;
