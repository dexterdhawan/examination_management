import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { FIELD_LIMITS, UNIVERSITY_INFO } from '../lib/types';

export function ContactPage() {
  const { pushToast } = useToast();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2 || cleanName.length > FIELD_LIMITS.nameMax) {
      setError('Please enter your full name (2–120 characters).');
      return;
    }
    if (!FIELD_LIMITS.emailPattern.test(cleanEmail) || cleanEmail.length > 200) {
      setError('Please enter a valid email address.');
      return;
    }
    if (cleanSubject.length < 3 || cleanSubject.length > 140) {
      setError('Please enter a brief subject (3–140 characters).');
      return;
    }
    if (cleanMessage.length < FIELD_LIMITS.messageMin || cleanMessage.length > FIELD_LIMITS.messageMax) {
      setError('Please enter your message (10–1500 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'contactMessages'), {
        fullName: cleanName,
        email: cleanEmail,
        subject: cleanSubject,
        message: cleanMessage,
        status: 'New',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubmitted(true);
      setFullName('');
      setEmail('');
      setSubject('');
      setMessage('');
      pushToast('Your inquiry has been submitted to the Examination Office.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'contactMessages');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-16">
      <header className="max-w-2xl mb-12">
        <p className="text-xs font-medium text-[#9F7C37] dark:text-[#D1B26E] mb-3">
          Office of the Controller of Examinations
        </p>
        <h1 className="font-display text-4xl font-semibold text-[#0F274A] dark:text-white text-balance">
          Contact Sri Sai University
        </h1>
        <p className="mt-3 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          Reach out for examination schedule clarifications, hall ticket corrections, transcript requests, or general university inquiries.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-6 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-8">
          <div className="flex items-start gap-3.5">
            <MapPin className="w-5 h-5 text-[#0F274A] dark:text-[#D1B26E] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Campus Address</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{UNIVERSITY_INFO.address}</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 pt-5 border-t border-slate-100 dark:border-[#1E2D4A]">
            <Phone className="w-5 h-5 text-[#0F274A] dark:text-[#D1B26E] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Telephone</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-mono tabular-nums">{UNIVERSITY_INFO.phone}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300 font-mono tabular-nums">{UNIVERSITY_INFO.officePhone}</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 pt-5 border-t border-slate-100 dark:border-[#1E2D4A]">
            <Mail className="w-5 h-5 text-[#0F274A] dark:text-[#D1B26E] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Official Email</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{UNIVERSITY_INFO.email}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">{UNIVERSITY_INFO.controllerEmail}</p>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-100 dark:border-[#1E2D4A]">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Office Hours</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Monday to Saturday, 09:00 AM – 04:30 PM IST</p>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-8">
          {submitted ? (
            <div className="py-10 text-center space-y-4">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 dark:text-emerald-400 mx-auto" />
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">Inquiry Received</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                Thank you for writing to Sri Sai University, Palampur. Administrators can now review your inquiry directly inside the portal inbox.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-4 py-2 text-sm font-medium text-[#0F274A] dark:text-blue-400 border border-slate-200 dark:border-[#1E2D4A] rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <h2 className="font-display text-2xl font-semibold text-[#0F274A] dark:text-white">Send an Inquiry</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="c-name" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="c-name"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nameMax}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F274A]/30"
                  />
                </div>
                <div>
                  <label htmlFor="c-email" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="c-email"
                    type="email"
                    required
                    maxLength={200}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F274A]/30"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="c-subject" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Subject
                </label>
                <input
                  id="c-subject"
                  type="text"
                  required
                  maxLength={140}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., BCA Semester 6 Admit Card Correction"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F274A]/30"
                />
              </div>

              <div>
                <label htmlFor="c-msg" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Message
                </label>
                <textarea
                  id="c-msg"
                  rows={5}
                  required
                  maxLength={FIELD_LIMITS.messageMax}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your question, roll number (if applicable), and semester..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F274A]/30 resize-y"
                />
              </div>

              {error && <p className="text-sm text-red-700 dark:text-red-400" role="alert">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Inquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
