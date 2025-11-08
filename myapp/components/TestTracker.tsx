import React, { useContext, useState, useMemo, useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { UserContext } from '../types';
import { TestResult, TestType, TestSyllabusItem, UpcomingTest, User, SubjectName, Document } from '../types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, ScatterChart, Scatter, BarChart, Bar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import { XMarkIcon, PlusIcon, DocumentArrowUpIcon, LinkIcon, PencilIcon, TrashIcon, AcademicCapIcon, CalendarDaysIcon, ChevronDownIcon, ClockIcon, CheckCircleIcon, ChartBarIcon } from '@heroicons/react/24/outline';
import { listFilesFromDrive, DriveFile } from '../services/driveService';

// --- Analytics Data & Functions ---
const jeeMainsPercentileData: { marks: [number, number]; percentile: [number, number] }[] = [
    { marks: [281, 300], percentile: [99.999, 100] }, { marks: [270, 280], percentile: [99.991, 99.994] },
    { marks: [262, 269], percentile: [99.977, 99.990] }, { marks: [250, 261], percentile: [99.960, 99.975] },
    { marks: [240, 249], percentile: [99.935, 99.956] }, { marks: [230, 239], percentile: [99.901, 99.928] },
    { marks: [220, 229], percentile: [99.851, 99.893] }, { marks: [210, 219], percentile: [99.795, 99.845] },
    { marks: [200, 209], percentile: [99.710, 99.782] }, { marks: [190, 199], percentile: [99.597, 99.688] },
    { marks: [180, 189], percentile: [99.456, 99.573] }, { marks: [170, 179], percentile: [99.272, 99.431] },
    { marks: [160, 169], percentile: [99.028, 99.239] }, { marks: [150, 159], percentile: [98.732, 98.990] },
    { marks: [140, 149], percentile: [98.317, 98.666] }, { marks: [130, 139], percentile: [97.811, 98.254] },
    { marks: [120, 129], percentile: [97.142, 97.685] }, { marks: [110, 119], percentile: [96.204, 96.978] },
    { marks: [100, 109], percentile: [94.998, 96.064] }, { marks: [90, 99], percentile: [93.471, 94.749] },
    { marks: [80, 89], percentile: [91.072, 93.152] }, { marks: [70, 79], percentile: [87.512, 90.702] },
    { marks: [60, 69], percentile: [82.016, 86.907] }, { marks: [50, 59], percentile: [73.287, 80.982] },
    { marks: [40, 49], percentile: [58.151, 71.302] }, { marks: [30, 39], percentile: [37.694, 56.569] },
    { marks: [21, 29], percentile: [13.495, 33.229] }, { marks: [0, 20], percentile: [0.843, 9.695] }
];

const jeeAdvancedRankData: { marks: [number, number]; rank: string }[] = [
    { marks: [278, Infinity], rank: '1 - 101' }, { marks: [262, 277], rank: '201 - 500' },
    { marks: [234, 261], rank: '501 - 1000' }, { marks: [208, 233], rank: '1001 - 1500' },
    { marks: [193, 207], rank: '1501 - 2000' }, { marks: [181, 192], rank: '1501 - 2000' },
    { marks: [172, 180], rank: '2001 - 2500' }, { marks: [165, 171], rank: '2501 - 3000' },
    { marks: [154, 164], rank: '3001 - 4000' }, { marks: [149, 153], rank: '4001 - 4500' },
    { marks: [145, 148], rank: '4501 - 5000' }, { marks: [135, 144], rank: '5001 - 6701' },
    { marks: [120, 134], rank: '6801 - 9901' }, { marks: [110, 119], rank: '10001 - 13001' },
    { marks: [105, 109], rank: '13101 - 14901' }, { marks: [100, 104], rank: '15001 - 17001' },
    { marks: [94, 99], rank: '17101 - 19901' }, { marks: [86, 93], rank: '20001 - 24901' },
    { marks: [80, 85], rank: '25001 - 29101' }, { marks: [74, 79], rank: '29201 - 33801' },
    { marks: [0, 73], rank: '> 33801' }
];

const getJeeMainsPercentile = (score: number): string => {
    const range = jeeMainsPercentileData.find(d => score >= d.marks[0] && score <= d.marks[1]);
    if (!range) return "N/A";
    if (range.percentile[0] === 99.999) return "99.999+";
    const avgPercentile = (range.percentile[0] + range.percentile[1]) / 2;
    return `~ ${avgPercentile.toFixed(3)}`;
};

const calculateRank = (percentile: number, totalStudents: number): string => {
    if (isNaN(percentile)) return "N/A";
    const rank = Math.round((100 - percentile) / 100 * totalStudents);
    return `~ ${rank.toLocaleString()}`;
};

const getJeeAdvancedRank = (score: number): string => {
    const range = jeeAdvancedRankData.find(d => score >= d.marks[0] && score <= d.marks[1]);
    return range ? range.rank : "N/A";
};

const formatDateToDDMMYYYY = (date: Date | string): string => {
    const d = typeof date === 'string' && !date.includes('T') ? new Date(`${date}T00:00:00`) : new Date(date);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
};

const formatTimeToAMPM = (time: string): string => { 
    if (!time || !time.includes(':')) return '';
    const [hour, minute] = time.split(':').map(Number);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const formattedHour = hour % 12 || 12;
    return `${String(formattedHour).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${ampm}`;
};

// --- Reusable Components ---
const Modal: React.FC<{ children: React.ReactNode, onClose: () => void, title: string, maxWidth?: string }> = ({ children, onClose, title, maxWidth = 'max-w-3xl' }) => {
     useEffect(() => {
        document.body.style.overflow = 'hidden';
        const handleEsc = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
        window.addEventListener('keydown', handleEsc);
        return () => { 
            document.body.style.overflow = 'auto';
            window.removeEventListener('keydown', handleEsc);
        };
    }, [onClose]);

    return ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
            <div className={`bg-surface/90 backdrop-blur-sm rounded-xl shadow-2xl w-full ${maxWidth} p-6 relative max-h-[90vh] flex flex-col transition-transform duration-300 scale-95 animate-fade-in border border-primary`} onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-start">
                    <h2 className="text-2xl font-bold text-text-primary mb-4 flex-shrink-0">{title}</h2>
                    <button onClick={onClose} className="absolute top-4 right-4 text-text-secondary hover:text-primary transition-transform hover:rotate-90"><XMarkIcon className="w-6 h-6" /></button>
                </div>
                <div className="overflow-y-auto pr-2 -mr-2 flex-grow">
                    {children}
                </div>
            </div>
        </div>,
        document.getElementById('popover-root')!
    );
};

const Countdown: React.FC<{ targetDate: string, targetTime: string }> = ({ targetDate, targetTime }) => {
    const calculateTimeLeft = useCallback(() => {
        const difference = +new Date(`${targetDate}T${targetTime || '00:00'}`) - +new Date();
        let timeLeft: { [key: string]: number } = {};
        if (difference > 0) {
            timeLeft = {
                days: Math.floor(difference / (1000 * 60 * 60 * 24)),
                hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
                minutes: Math.floor((difference / 1000 / 60) % 60),
            };
        }
        return timeLeft;
    }, [targetDate, targetTime]);

    const [timeLeft, setTimeLeft] = useState(calculateTimeLeft());
    useEffect(() => {
        const timer = setTimeout(() => { setTimeLeft(calculateTimeLeft()); }, 1000 * 60);
        return () => clearTimeout(timer);
    });

    const timerComponents = Object.entries(timeLeft).map(([interval, value]) => (
        <div key={interval} className="text-center">
            <span className="text-lg font-bold text-primary">{String(value).padStart(2, '0')}</span>
            <span className="text-xs block text-text-secondary capitalize">{interval}</span>
        </div>
    ));

    return (
        <div className="flex justify-center gap-2 font-mono">
            {timerComponents.length ? timerComponents : <span className="text-danger font-semibold">Time's up!</span>}
        </div>
    );
};

// --- Form Components ---
const UpcomingTestForm: React.FC<{
    initialState: Partial<UpcomingTest>;
    onSubmit: (test: Omit<UpcomingTest, 'id'>) => void;
    onClose: () => void;
    user: User | null;
}> = ({ initialState, onSubmit, onClose, user }) => {
    const [form, setForm] = useState({
        name: initialState.name || '',
        date: initialState.date || new Date().toISOString().split('T')[0],
        time: initialState.time || '09:00',
        type: initialState.type || 'JEE Mains',
        totalMarks: initialState.totalMarks?.toString() || '300',
        targetMarks: initialState.targetMarks?.toString() || '250',
        testScope: initialState.testScope || 'Full Syllabus',
        customSyllabus: initialState.customSyllabus || '',
    });
    const [syllabus, setSyllabus] = useState<TestSyllabusItem[]>(initialState.syllabus || []);
    const allChapters = useMemo(() => !user ? { Physics: [], Chemistry: [], Math: [] } : { Physics: user.topics.physics.chapters.map(c => c.name), Chemistry: user.topics.chemistry.sections.flatMap(s => s.chapters).map(c => c.name), Math: user.topics.math.chapters.map(c => c.name) }, [user]);

    const handleSyllabusChange = (subject: string, chapter: string, checked: boolean) => setSyllabus(prev => checked ? [...prev, { subject, chapter }] : prev.filter(s => !(s.subject === subject && s.chapter === chapter)));
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSubmit({ ...form, totalMarks: Number(form.totalMarks) || 0, targetMarks: Number(form.targetMarks) || 0, type: form.type as TestType, syllabus });
    };

    const inputStyle = "w-full p-2 bg-background rounded-md text-text-secondary border border-accent focus:outline-none focus:ring-2 focus:ring-primary";
    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <input type="text" placeholder="Test Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className={inputStyle} required />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} className={inputStyle} required />
                <input type="time" value={form.time} onChange={e => setForm({...form, time: e.target.value})} className={inputStyle} required />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <select value={form.type} onChange={e => setForm({...form, type: e.target.value as TestType})} className={inputStyle}>
                    {(['JEE Mains', 'JEE Advanced', 'Board'] as TestType[]).map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={form.testScope} onChange={e => setForm({...form, testScope: e.target.value})} className={inputStyle}>
                    <option>Full Syllabus</option><option>Part Syllabus</option><option>Chapter-wise</option>
                </select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input type="number" placeholder="Max Marks" value={form.totalMarks} onChange={e => setForm({...form, totalMarks: e.target.value})} className={inputStyle} required />
                <input type="number" placeholder="Target Marks" value={form.targetMarks} onChange={e => setForm({...form, targetMarks: e.target.value})} className={inputStyle} required />
            </div>
            <div>
                <h3 className="text-lg font-semibold text-text-primary mb-2">Syllabus</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-h-40 overflow-y-auto bg-background p-3 rounded-lg border border-accent">
                    {(Object.keys(allChapters) as SubjectName[]).map(subject => (
                        <div key={subject}>
                            <h4 className="font-bold text-text-primary mb-1">{subject}</h4>
                            <div className="space-y-1">{allChapters[subject].map(chapter => (<label key={chapter} className="flex items-center space-x-2 text-sm text-text-secondary cursor-pointer"><input type="checkbox" checked={syllabus.some(s => s.subject === subject && s.chapter === chapter)} onChange={e => handleSyllabusChange(subject, chapter, e.target.checked)} className="h-4 w-4 rounded bg-accent border-secondary text-primary-light focus:ring-primary"/><span>{chapter}</span></label>))}</div>
                        </div>
                    ))}
                </div>
            </div>
            <textarea placeholder="Custom syllabus notes..." value={form.customSyllabus} onChange={e => setForm({...form, customSyllabus: e.target.value})} className={`${inputStyle} h-20`}></textarea>
            <button type="submit" className="w-full bg-primary text-white py-2 rounded-md font-semibold hover:bg-primary-light transition-transform hover:scale-105">Save Test</button>
        </form>
    );
};

const TestForm: React.FC<{
    initialState: Partial<TestResult>;
    onSubmit: (test: Partial<TestResult>, completedUpcomingTestId?: string, driveFile?: DriveFile) => void;
    onClose: () => void;
    isEdit: boolean;
    upcomingTests: UpcomingTest[];
    user: User | null;
}> = ({ initialState, onSubmit, onClose, isEdit, upcomingTests, user }) => {
    const [form, setForm] = useState({
        name: initialState.name || '',
        date: initialState.date || '',
        type: initialState.type || 'JEE Mains',
        physics: initialState.marks?.physics.toString() || '',
        chemistry: initialState.marks?.chemistry.toString() || '',
        math: initialState.marks?.math.toString() || '',
        negPhysics: initialState.negativeMarks?.physics.toString() || '0',
        negChemistry: initialState.negativeMarks?.chemistry.toString() || '0',
        negMath: initialState.negativeMarks?.math.toString() || '0',
        totalMarks: initialState.totalMarks?.toString() || '300',
        feedback: initialState.feedback || '',
        learnings: initialState.learnings || '',
        classRank: initialState.classRank?.toString() || '',
        testScope: initialState.testScope || 'Full Syllabus',
    });
    const [syllabus, setSyllabus] = useState<TestSyllabusItem[]>(initialState.syllabus || []);
    const [customSyllabus, setCustomSyllabus] = useState(initialState.customSyllabus || '');
    const [pdfFileId, setPdfFileId] = useState(initialState.testPdfFileId || '');
    const [selectedUpcomingTestId, setSelectedUpcomingTestId] = useState('');
    const [driveFiles, setDriveFiles] = useState<DriveFile[]>([]);
    const [isLoadingFiles, setIsLoadingFiles] = useState(false);

    const allChapters = useMemo(() => !user ? { Physics: [], Chemistry: [], Math: [] } : { Physics: user.topics.physics.chapters.map(c => c.name), Chemistry: user.topics.chemistry.sections.flatMap(s => s.chapters).map(c => c.name), Math: user.topics.math.chapters.map(c => c.name) }, [user]);

    useEffect(() => {
        const fetchDriveFiles = async () => {
            if (user?.driveFolderId && user?.driveServiceAccountCreds) {
                setIsLoadingFiles(true);
                try {
                    const files = await listFilesFromDrive(user.driveServiceAccountCreds, user.driveFolderId);
                    const relevantFiles = files
                        .filter(file => ['application/pdf', 'image/png', 'image/jpeg'].includes(file.mimeType));
                    setDriveFiles(relevantFiles);
                } catch (error) {
                    console.error("Failed to fetch files from Drive:", error);
                } finally {
                    setIsLoadingFiles(false);
                }
            }
        };
        fetchDriveFiles();
    }, [user]);

    useEffect(() => {
        if (selectedUpcomingTestId) {
            const selectedTest = upcomingTests.find(t => t.id === selectedUpcomingTestId);
            if (selectedTest) {
                setForm(prev => ({ ...prev, name: selectedTest.name, date: selectedTest.date, type: selectedTest.type, testScope: selectedTest.testScope || 'Part Syllabus', totalMarks: selectedTest.totalMarks.toString() }));
                setSyllabus(selectedTest.syllabus || []);
                setCustomSyllabus(selectedTest.customSyllabus || '');
            }
        } else if (!isEdit) {
             setForm({
                name: '', date: '', type: 'JEE Mains',
                physics: '', chemistry: '', math: '',
                negPhysics: '0', negChemistry: '0', negMath: '0',
                totalMarks: '300', feedback: '', learnings: '', classRank: '', testScope: 'Full Syllabus',
            });
            setSyllabus([]);
            setCustomSyllabus('');
        }
    }, [selectedUpcomingTestId, upcomingTests, isEdit]);

    const handleSyllabusChange = (subject: string, chapter: string, checked: boolean) => setSyllabus(prev => checked ? [...prev, { subject, chapter }] : prev.filter(s => !(s.subject === subject && s.chapter === chapter)));

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const submittedTest: Partial<TestResult> = {
            name: form.name, date: form.date, type: form.type as TestType,
            marks: { 
                physics: Number(form.physics) || 0, 
                chemistry: Number(form.chemistry) || 0, 
                math: Number(form.math) || 0 
            },
            negativeMarks: {
                physics: Number(form.negPhysics) || 0,
                chemistry: Number(form.negChemistry) || 0,
                math: Number(form.negMath) || 0,
            },
            totalMarks: Number(form.totalMarks) || 0,
            feedback: form.feedback, learnings: form.learnings,
            testPdfFileId: pdfFileId,
            classRank: Number(form.classRank) || null,
            testScope: form.testScope,
            syllabus: syllabus,
            customSyllabus: customSyllabus,
        };
        const driveFile = driveFiles.find(f => f.id === pdfFileId);
        onSubmit(submittedTest, selectedUpcomingTestId || undefined, driveFile);
    };

    const inputStyle = "w-full p-2 bg-background rounded-md text-text-secondary border border-accent focus:outline-none focus:ring-2 focus:ring-primary";
    const textareaStyle = `${inputStyle} h-24 resize-none`;

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            {!isEdit && (
                <div>
                    <label className="text-sm font-medium text-text-primary">Link to Upcoming Test (Optional)</label>
                    <select value={selectedUpcomingTestId} onChange={e => setSelectedUpcomingTestId(e.target.value)} className={inputStyle}>
                        <option value="">-- Add a new test result --</option>
                        {upcomingTests.map(test => <option key={test.id} value={test.id}>{test.name} ({formatDateToDDMMYYYY(test.date)})</option>)}
                    </select>
                </div>
            )}
            <input type="text" placeholder="Test Name (e.g., AITS-3)" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className={inputStyle} required />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} className={inputStyle} required />
                 <select value={form.type} onChange={e => setForm({...form, type: e.target.value as TestType})} className={inputStyle}>
                    {(['JEE Mains', 'JEE Advanced', 'Board'] as TestType[]).map(t => <option key={t} value={t}>{t}</option>)}
                </select>
            </div>
            <div>
                <label className="text-sm font-medium text-text-primary">Gross Marks (Before Negatives)</label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <input type="number" placeholder="Physics" value={form.physics} onChange={e => setForm({...form, physics: e.target.value})} className={inputStyle} required />
                    <input type="number" placeholder="Chemistry" value={form.chemistry} onChange={e => setForm({...form, chemistry: e.target.value})} className={inputStyle} required />
                    <input type="number" placeholder="Math" value={form.math} onChange={e => setForm({...form, math: e.target.value})} className={inputStyle} required />
                </div>
            </div>
             <div>
                <label className="text-sm font-medium text-text-primary">Negative Marks</label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <input type="number" placeholder="Physics" value={form.negPhysics} onChange={e => setForm({...form, negPhysics: e.target.value})} className={inputStyle} />
                    <input type="number" placeholder="Chemistry" value={form.negChemistry} onChange={e => setForm({...form, negChemistry: e.target.value})} className={inputStyle} />
                    <input type="number" placeholder="Math" value={form.negMath} onChange={e => setForm({...form, negMath: e.target.value})} className={inputStyle} />
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                 <div>
                    <label className="text-sm font-medium text-text-primary">Max Marks</label>
                    <input type="number" value={form.totalMarks} onChange={e => setForm({...form, totalMarks: e.target.value})} className={inputStyle} required />
                </div>
                 <div>
                    <label className="text-sm font-medium text-text-primary">Class Rank</label>
                    <input type="number" placeholder="e.g., 5" value={form.classRank} onChange={e => setForm({...form, classRank: e.target.value})} className={inputStyle} />
                </div>
                 <div>
                    <label className="text-sm font-medium text-text-primary">Test Scope</label>
                    <select value={form.testScope} onChange={e => setForm({...form, testScope: e.target.value})} className={inputStyle}>
                        <option>Full Syllabus</option><option>Part Syllabus</option><option>Chapter-wise</option>
                    </select>
                 </div>
            </div>
            <div>
                <label className="text-sm font-medium text-text-primary">Test Paper (Optional)</label>
                <select value={pdfFileId} onChange={e => setPdfFileId(e.target.value)} className={inputStyle} disabled={isLoadingFiles}>
                    <option value="">{isLoadingFiles ? 'Loading files...' : '-- Select from Google Drive --'}</option>
                    {driveFiles.map(file => <option key={file.id} value={file.id}>{file.name}</option>)}
                </select>
            </div>
             <div>
                <h3 className="text-lg font-semibold text-text-primary mb-2">Syllabus</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-h-40 overflow-y-auto bg-background p-3 rounded-lg border border-accent">
                    {(Object.keys(allChapters) as SubjectName[]).map(subject => (
                        <div key={subject}>
                            <h4 className="font-bold text-text-primary mb-1">{subject}</h4>
                            <div className="space-y-1">{allChapters[subject].map(chapter => (<label key={chapter} className="flex items-center space-x-2 text-sm text-text-secondary cursor-pointer"><input type="checkbox" checked={syllabus.some(s => s.subject === subject && s.chapter === chapter)} onChange={e => handleSyllabusChange(subject, chapter, e.target.checked)} className="h-4 w-4 rounded bg-accent border-secondary text-primary-light focus:ring-primary"/><span>{chapter}</span></label>))}</div>
                        </div>
                    ))}
                </div>
            </div>
            <textarea placeholder="Custom syllabus notes..." value={customSyllabus} onChange={e => setCustomSyllabus(e.target.value)} className={`${inputStyle} h-20`}></textarea>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <textarea placeholder="Key learnings & takeaways..." value={form.learnings} onChange={e => setForm({...form, learnings: e.target.value})} className={textareaStyle}></textarea>
                <textarea placeholder="General feedback & areas for improvement..." value={form.feedback} onChange={e => setForm({...form, feedback: e.target.value})} className={textareaStyle}></textarea>
            </div>
            <button type="submit" className="w-full bg-primary text-white py-2 rounded-md font-semibold hover:bg-primary-light transition-transform hover:scale-105">{isEdit ? 'Save Changes' : 'Add Test Result'}</button>
        </form>
    );
};

const testDefaults: Omit<TestResult, 'id'> = {
    name: '', date: '', type: 'JEE Mains',
    marks: { physics: 0, chemistry: 0, math: 0 },
    negativeMarks: { physics: 0, chemistry: 0, math: 0 },
    totalMarks: 0, syllabus: [], customSyllabus: '',
    analysisDone: false, feedback: '', learnings: ''
};

const TestDetailModal: React.FC<{ test: TestResult, onClose: () => void, onEdit: () => void, user: User | null }> = ({ test, onClose, onEdit, user }) => {
    const netMarks = useMemo(() => {
        const neg = test.negativeMarks || { physics: 0, chemistry: 0, math: 0 };
        return {
            physics: test.marks.physics - neg.physics,
            chemistry: test.marks.chemistry - neg.chemistry,
            math: test.marks.math - neg.math,
            total: (test.marks.physics - neg.physics) + (test.marks.chemistry - neg.chemistry) + (test.marks.math - neg.math)
        };
    }, [test]);

    const performancePrediction = useMemo(() => {
        if (test.type === 'JEE Mains') {
            const percentile = getJeeMainsPercentile(netMarks.total);
            const rank = calculateRank(parseFloat(percentile.replace('~ ', '')), 1200000); // Assuming 12 lakh students
            return { title: "Est. JEE Mains Percentile", value: percentile, subtitle: "Est. All India Rank", subvalue: rank };
        }
        if (test.type === 'JEE Advanced') {
            const rank = getJeeAdvancedRank(netMarks.total);
            return { title: "Est. JEE Advanced Rank", value: rank };
        }
        return null;
    }, [test.type, netMarks.total]);

    const scoreData = [
        { name: 'Physics', value: netMarks.physics },
        { name: 'Chemistry', value: netMarks.chemistry },
        { name: 'Math', value: netMarks.math },
    ];
    const COLORS = ['#3b82f6', '#10b981', '#f59e0b'];

    return (
        <Modal onClose={onClose} title={test.name} maxWidth="max-w-4xl">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                    <div className="bg-background p-4 rounded-lg">
                        <h3 className="text-lg font-bold text-text-primary text-center mb-2">Score Breakdown</h3>
                        <ResponsiveContainer width="100%" height={200}>
                            <BarChart data={scoreData} layout="vertical">
                                <XAxis type="number" hide />
                                <YAxis type="category" dataKey="name" width={80} tick={{ fill: 'rgb(var(--color-text-secondary))' }}/>
                                <Tooltip />
                                <Bar dataKey="value" name="Score" barSize={20}>
                                    {scoreData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    {test.syllabus.length > 0 && <div className="bg-background p-4 rounded-lg">
                        <h3 className="font-semibold text-text-primary mb-2">Syllabus</h3>
                        <ul className="list-disc list-inside text-sm text-text-secondary">{test.syllabus.map(s => <li key={`${s.subject}-${s.chapter}`}>{s.subject}: {s.chapter}</li>)}</ul>
                        {test.customSyllabus && <p className="text-sm text-text-secondary mt-2 italic">Notes: {test.customSyllabus}</p>}
                    </div>}
                    {test.learnings && <div className="bg-background p-4 rounded-lg"><h3 className="font-semibold">Learnings</h3><p className="whitespace-pre-wrap text-sm">{test.learnings}</p></div>}
                    {test.feedback && <div className="bg-background p-4 rounded-lg"><h3 className="font-semibold">Feedback</h3><p className="whitespace-pre-wrap text-sm">{test.feedback}</p></div>}
                </div>
                <div className="space-y-4">
                    <div className="bg-background p-4 rounded-lg text-center"><p className="text-sm text-text-secondary">Total Score</p><p className="text-5xl font-bold text-primary">{netMarks.total}<span className="text-2xl text-text-secondary">/{test.totalMarks}</span></p></div>
                    {performancePrediction && <div className="bg-background p-4 rounded-lg text-center"><p className="text-sm text-text-secondary">{performancePrediction.title}</p><p className="text-3xl font-bold text-primary">{performancePrediction.value}</p>{performancePrediction.subtitle && <><p className="text-sm text-text-secondary mt-2">{performancePrediction.subtitle}</p><p className="text-xl font-bold text-primary">{performancePrediction.subvalue}</p></>}</div>}
                    {test.classRank && <div className="bg-background p-4 rounded-lg text-center"><p className="text-sm text-text-secondary">Class Rank</p><p className="text-3xl font-bold text-primary">{test.classRank}</p></div>}
                    {test.testPdfFileId && <a href={`https://drive.google.com/file/d/${test.testPdfFileId}/view`} target="_blank" rel="noopener noreferrer" className="block w-full text-center bg-primary/20 text-primary p-3 rounded-lg font-semibold hover:bg-primary/30">View Test Paper</a>}
                    <button onClick={onEdit} className="w-full bg-accent text-text-primary p-3 rounded-lg font-semibold hover:bg-secondary/30">Edit Details</button>
                </div>
            </div>
        </Modal>
    );
};


export const TestTracker: React.FC = () => {
    const { user, updateUser } = useContext(UserContext);

    const [modal, setModal] = useState<'addTest' | 'editTest' | 'viewTest' | 'addUpcoming' | 'editUpcoming' | 'deleteTest' | 'deleteUpcoming' | null>(null);
    const [selectedItem, setSelectedItem] = useState<TestResult | UpcomingTest | null>(null);

    const handleSaveTest = (testData: Partial<TestResult>, completedUpcomingTestId?: string, driveFile?: DriveFile) => {
        updateUser((prevUser: User) => {
            if (!prevUser) return prevUser;

            let updatedTests: TestResult[];
            let updatedUpcomingTests = prevUser.upcomingTests || [];

            if (modal === 'editTest' && selectedItem) {
                updatedTests = prevUser.tests.map(t => t.id === selectedItem.id ? { ...t, ...testData } as TestResult : t);
            } else {
                const newTest: TestResult = { ...testDefaults, ...testData, id: Date.now().toString(), analysisDone: false };
                updatedTests = [newTest, ...(prevUser.tests || [])];
                
                if (completedUpcomingTestId) {
                    updatedUpcomingTests = updatedUpcomingTests.filter(t => t.id !== completedUpcomingTestId);
                }
            }

            let updatedDocuments = prevUser.documents || [];
            if (driveFile && testData.testPdfFileId && !updatedDocuments.some(d => d.id === driveFile.id)) {
                 const newDocument: Document = {
                    id: driveFile.id, driveFileId: driveFile.id, name: driveFile.name, mimeType: driveFile.mimeType,
                    dateAdded: new Date().toISOString(), type: 'Test Paper', subject: 'Other', chapter: testData.syllabus?.[0]?.chapter || undefined
                };
                updatedDocuments = [...updatedDocuments, newDocument];
            }
            
            const finalUser = { 
                ...prevUser, 
                tests: updatedTests.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
                upcomingTests: updatedUpcomingTests,
                documents: updatedDocuments
            };
            return finalUser;
        }, { type: 'ADD_TEST', test: { ...testDefaults, ...testData } });
        setModal(null);
        setSelectedItem(null);
    };

    const handleSaveUpcomingTest = (testData: Omit<UpcomingTest, 'id'>) => {
        updateUser((prevUser: User) => {
            if (!prevUser) return prevUser;
            let updatedUpcomingTests;
            if (modal === 'editUpcoming' && selectedItem) {
                updatedUpcomingTests = prevUser.upcomingTests.map(t => t.id === selectedItem.id ? { ...t, ...testData } as UpcomingTest : t);
            } else {
                updatedUpcomingTests = [...(prevUser.upcomingTests || []), { ...testData, id: Date.now().toString() }];
            }
            return { ...prevUser, upcomingTests: updatedUpcomingTests.sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()) };
        });
        setModal(null);
        setSelectedItem(null);
    };

    const handleDelete = () => {
        if (!selectedItem) return;
        updateUser(prev => {
            if (!prev) return prev;
            if (modal === 'deleteTest') {
                return { ...prev, tests: prev.tests.filter(t => t.id !== selectedItem.id) };
            }
            if (modal === 'deleteUpcoming') {
                return { ...prev, upcomingTests: prev.upcomingTests.filter(t => t.id !== selectedItem.id) };
            }
            return prev;
        });
        setModal(null);
        setSelectedItem(null);
    };

    const performanceData = useMemo(() => {
        return (user?.tests || [])
            .slice()
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
            .map(t => {
                const neg = t.negativeMarks || { p: 0, c: 0, m: 0 };
                return {
                    name: t.name,
                    date: formatDateToDDMMYYYY(t.date),
                    Score: (t.marks.physics - neg.physics) + (t.marks.chemistry - neg.chemistry) + (t.marks.math - neg.math),
                    Negative: neg.physics + neg.chemistry + neg.math
                };
            });
    }, [user?.tests]);

    return (
        <div className="space-y-6">
            {modal === 'addTest' && <Modal onClose={() => setModal(null)} title="Add New Test Result"><TestForm onClose={() => setModal(null)} onSubmit={handleSaveTest} initialState={{}} isEdit={false} upcomingTests={user?.upcomingTests || []} user={user} /></Modal>}
            {modal === 'editTest' && selectedItem && <Modal onClose={() => setModal(null)} title="Edit Test Result"><TestForm onClose={() => setModal(null)} onSubmit={handleSaveTest} initialState={selectedItem as TestResult} isEdit={true} upcomingTests={user?.upcomingTests || []} user={user} /></Modal>}
            {modal === 'viewTest' && selectedItem && <TestDetailModal test={selectedItem as TestResult} onClose={() => setModal(null)} user={user} onEdit={() => { setModal('editTest'); }} />}
            {modal === 'addUpcoming' && <Modal onClose={() => setModal(null)} title="Schedule Upcoming Test"><UpcomingTestForm onClose={() => setModal(null)} onSubmit={handleSaveUpcomingTest} initialState={{}} user={user} /></Modal>}
            {modal === 'editUpcoming' && selectedItem && <Modal onClose={() => setModal(null)} title="Edit Upcoming Test"><UpcomingTestForm onClose={() => setModal(null)} onSubmit={handleSaveUpcomingTest} initialState={selectedItem as UpcomingTest} user={user} /></Modal>}
            {(modal === 'deleteTest' || modal === 'deleteUpcoming') && selectedItem && <Modal onClose={() => setModal(null)} title="Confirm Deletion" maxWidth="max-w-md"><p>Are you sure you want to delete "{selectedItem.name}"?</p><div className="flex justify-end gap-2 mt-4"><button onClick={() => setModal(null)} className="px-4 py-2 bg-accent rounded-md">Cancel</button><button onClick={handleDelete} className="px-4 py-2 bg-danger text-white rounded-md">Delete</button></div></Modal>}

            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                <h1 className="text-3xl font-bold text-text-primary">Test Tracker</h1>
                <div className="flex gap-2">
                    <button onClick={() => setModal('addTest')} className="bg-primary/20 text-primary py-2 px-4 rounded-md font-semibold hover:bg-primary/30 flex items-center"><PlusIcon className="w-5 h-5 mr-2"/>Add Result</button>
                    <button onClick={() => setModal('addUpcoming')} className="bg-accent text-text-primary py-2 px-4 rounded-md font-semibold hover:bg-secondary/20 flex items-center"><CalendarDaysIcon className="w-5 h-5 mr-2"/>Schedule Test</button>
                </div>
            </div>

            <div className="p-6 rounded-2xl border-2 border-primary bg-surface/50 backdrop-blur-sm">
                <h2 className="text-xl font-bold text-text-primary mb-4">Upcoming Tests</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(user?.upcomingTests || []).map(test => (
                        <div key={test.id} className="bg-background p-4 rounded-lg border border-accent">
                            <div className="flex justify-between items-start"><h3 className="font-bold text-text-primary">{test.name}</h3><span className="text-xs bg-primary/20 text-primary px-2 py-1 rounded-full">{test.type}</span></div>
                            <p className="text-sm text-text-secondary">{formatDateToDDMMYYYY(test.date)} at {formatTimeToAMPM(test.time)}</p>
                            <Countdown targetDate={test.date} targetTime={test.time} />
                            <div className="flex justify-end gap-2 mt-2">
                                <button onClick={() => { setSelectedItem(test); setModal('editUpcoming'); }} className="p-1 hover:bg-accent rounded-full"><PencilIcon className="w-4 h-4 text-text-secondary"/></button>
                                <button onClick={() => { setSelectedItem(test); setModal('deleteUpcoming'); }} className="p-1 hover:bg-accent rounded-full"><TrashIcon className="w-4 h-4 text-danger"/></button>
                            </div>
                        </div>
                    ))}
                </div>
                {(user?.upcomingTests || []).length === 0 && <p className="text-center text-text-secondary py-4">No tests scheduled. Plan your next challenge!</p>}
            </div>
            
            {performanceData.length > 0 && <div className="p-6 rounded-2xl border-2 border-primary bg-surface/50 backdrop-blur-sm">
                <h2 className="text-xl font-bold text-text-primary mb-4">Performance Overview</h2>
                <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={performanceData}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="date" tick={{fontSize: 10}}/><YAxis/><Tooltip/><Legend/><Line type="monotone" dataKey="Score" stroke="#3b82f6" strokeWidth={2}/><Line type="monotone" dataKey="Negative" stroke="#ef4444" strokeWidth={2}/></LineChart>
                </ResponsiveContainer>
            </div>}
            
            <div className="p-6 rounded-2xl border-2 border-primary bg-surface/50 backdrop-blur-sm">
                <h2 className="text-xl font-bold text-text-primary mb-4">Test History</h2>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="text-sm text-text-secondary"><tr className="border-b border-accent"><th className="p-2 font-semibold">Date</th><th className="p-2 font-semibold">Name</th><th className="p-2 font-semibold">Type</th><th className="p-2 font-semibold">Score</th><th className="p-2 font-semibold">Actions</th></tr></thead>
                        <tbody>
                            {(user?.tests || []).map(test => {
                                const neg = test.negativeMarks || { physics: 0, chemistry: 0, math: 0 };
                                const totalScore = (test.marks.physics - neg.physics) + (test.marks.chemistry - neg.chemistry) + (test.marks.math - neg.math);
                                return (
                                <tr key={test.id} className="border-b border-accent/50 hover:bg-accent/50 cursor-pointer" onClick={() => { setSelectedItem(test); setModal('viewTest'); }}>
                                    <td className="p-2 text-text-secondary">{formatDateToDDMMYYYY(test.date)}</td>
                                    <td className="p-2 text-text-primary font-medium">{test.name}</td>
                                    <td className="p-2 text-text-secondary">{test.type}</td>
                                    <td className="p-2 text-text-primary font-bold">{totalScore}/{test.totalMarks}</td>
                                    <td className="p-2">
                                        <div className="flex gap-2" onClick={e => e.stopPropagation()}>
                                            <button onClick={() => { setSelectedItem(test); setModal('editTest'); }} className="p-1 hover:bg-accent rounded-full"><PencilIcon className="w-4 h-4 text-text-secondary"/></button>
                                            <button onClick={() => { setSelectedItem(test); setModal('deleteTest'); }} className="p-1 hover:bg-accent rounded-full"><TrashIcon className="w-4 h-4 text-danger"/></button>
                                        </div>
                                    </td>
                                </tr>
                            )})}
                        </tbody>
                    </table>
                </div>
            </div>
            
            <AdvancedAnalytics tests={user?.tests || []} />
        </div>
    );
};

const AdvancedAnalytics: React.FC<{ tests: TestResult[] }> = ({ tests }) => {
    const subjectPerformance = useMemo(() => {
        if (tests.length === 0) return [];
        const data: { [key in SubjectName]: { score: number, negative: number, max: number, count: number } } = { 
            Physics: { score: 0, negative: 0, max: 0, count: 0 }, 
            Chemistry: { score: 0, negative: 0, max: 0, count: 0 }, 
            Math: { score: 0, negative: 0, max: 0, count: 0 }
        };
        
        tests.forEach(test => {
            const neg = test.negativeMarks || { physics: 0, chemistry: 0, math: 0 };
            const maxPerSubject = test.totalMarks > 0 ? test.totalMarks / 3 : 100;
            
            data.Physics.score += test.marks.physics - neg.physics;
            data.Physics.negative += neg.physics;
            data.Physics.max += maxPerSubject;
            data.Physics.count++;
            
            data.Chemistry.score += test.marks.chemistry - neg.chemistry;
            data.Chemistry.negative += neg.chemistry;
            data.Chemistry.max += maxPerSubject;
            data.Chemistry.count++;

            data.Math.score += test.marks.math - neg.math;
            data.Math.negative += neg.math;
            data.Math.max += maxPerSubject;
            data.Math.count++;
        });

        return [
            { subject: 'Physics', '% Score': data.Physics.max > 0 ? Math.max(0, (data.Physics.score / data.Physics.max) * 100) : 0, 'Avg Negative': data.Physics.count > 0 ? data.Physics.negative / data.Physics.count : 0 },
            { subject: 'Chemistry', '% Score': data.Chemistry.max > 0 ? Math.max(0, (data.Chemistry.score / data.Chemistry.max) * 100) : 0, 'Avg Negative': data.Chemistry.count > 0 ? data.Chemistry.negative / data.Chemistry.count : 0 },
            { subject: 'Math', '% Score': data.Math.max > 0 ? Math.max(0, (data.Math.score / data.Math.max) * 100) : 0, 'Avg Negative': data.Math.count > 0 ? data.Math.negative / data.Math.count : 0 },
        ];
    }, [tests]);

    const negativeVsScore = useMemo(() => {
        return tests.map(test => {
            const neg = test.negativeMarks || { physics: 0, chemistry: 0, math: 0 };
            return {
                negative: neg.physics + neg.chemistry + neg.math,
                score: (test.marks.physics - neg.physics) + (test.marks.chemistry - neg.chemistry) + (test.marks.math - neg.math),
            }
        });
    }, [tests]);

    const scopePerformance = useMemo(() => {
        const scopeData: { [key: string]: { scores: number[]; count: number } } = {};
        tests.forEach(test => {
            const scope = test.testScope || 'N/A';
            if (!scopeData[scope]) {
                scopeData[scope] = { scores: [], count: 0 };
            }
            const neg = test.negativeMarks || { physics: 0, chemistry: 0, math: 0 };
            const netScore = (test.marks.physics - neg.physics) + (test.marks.chemistry - neg.chemistry) + (test.marks.math - neg.math);
            scopeData[scope].scores.push(netScore);
            scopeData[scope].count++;
        });
        return Object.entries(scopeData).map(([name, data]) => ({
            name,
            'Avg Score': data.scores.reduce((a, b) => a + b, 0) / data.count,
            'Tests': data.count
        }));
    }, [tests]);

    
    if (tests.length === 0) {
        return (
            <div className="p-6 rounded-2xl border-2 border-primary bg-surface/50 backdrop-blur-sm text-center text-text-secondary">
                <h2 className="text-xl font-bold text-text-primary mb-4">Advanced Analytics</h2>
                <p>Log some more tests to see advanced analytics.</p>
            </div>
        );
    }

    return (
        <div className="p-6 rounded-2xl border-2 border-primary bg-surface/50 backdrop-blur-sm">
            <h2 className="text-xl font-bold text-text-primary mb-4">Advanced Analytics</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div>
                    <h3 className="text-lg font-semibold text-center mb-2">Subject Performance vs. Negative Marks</h3>
                    <ResponsiveContainer width="100%" height={250}>
                        <BarChart data={subjectPerformance}>
                             <CartesianGrid strokeDasharray="3 3" />
                             <XAxis dataKey="subject" tick={{ fill: 'rgb(var(--color-text-secondary))' }}/>
                             <YAxis yAxisId="left" orientation="left" stroke="#3b82f6" label={{ value: '% Score', angle: -90, position: 'insideLeft' }} />
                             <YAxis yAxisId="right" orientation="right" stroke="#ef4444" label={{ value: 'Avg Negative', angle: 90, position: 'insideRight' }}/>
                             <Tooltip />
                             <Legend />
                             <Bar yAxisId="left" dataKey="% Score" fill="#3b82f6" />
                             <Bar yAxisId="right" dataKey="Avg Negative" fill="#ef4444" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                <div>
                    <h3 className="text-lg font-semibold text-center mb-2">Total Negative Marks vs. Final Score</h3>
                    <ResponsiveContainer width="100%" height={250}>
                        <ScatterChart>
                             <CartesianGrid strokeDasharray="3 3" />
                             <XAxis type="number" dataKey="negative" name="Negative Marks" unit="" tick={{ fill: 'rgb(var(--color-text-secondary))' }} />
                             <YAxis type="number" dataKey="score" name="Final Score" unit="" tick={{ fill: 'rgb(var(--color-text-secondary))' }}/>
                             <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                             <Scatter name="Tests" data={negativeVsScore} fill="#8b5cf6" />
                        </ScatterChart>
                    </ResponsiveContainer>
                </div>
                <div className="lg:col-span-2">
                    <h3 className="text-lg font-semibold text-center mb-2">Average Score by Test Scope</h3>
                    <ResponsiveContainer width="100%" height={250}>
                        <BarChart data={scopePerformance}>
                             <CartesianGrid strokeDasharray="3 3" />
                             <XAxis dataKey="name" tick={{ fill: 'rgb(var(--color-text-secondary))' }}/>
                             <YAxis />
                             <Tooltip />
                             <Legend />
                             <Bar dataKey="Avg Score" fill="#10b981" />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
};
