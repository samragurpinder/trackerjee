
import React, { useState, useContext, useMemo, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { UserContext } from '../types';
import { CoachingLog as CoachingLogType, SubjectName, User, CoachingLecture, CoachingTestActivity, CoachingLogActivity, Doubt, DailyPlanTask, TopicStatus, CoachingOtherActivity, DailyPlan, Document, Teacher } from '../types';
import { PlusIcon, XMarkIcon, PencilIcon, TrashIcon, BuildingLibraryIcon, AcademicCapIcon, BookOpenIcon, SparklesIcon, CalendarDaysIcon, DocumentDuplicateIcon, DocumentArrowUpIcon, LinkIcon, EyeIcon, ArrowTopRightOnSquareIcon, MagnifyingGlassIcon, CheckCircleIcon, ExclamationTriangleIcon, ArrowPathIcon, ChevronDownIcon, ArrowLeftIcon, ArrowRightIcon, Cog6ToothIcon, UserGroupIcon, FolderIcon } from '@heroicons/react/24/outline';
import { StarIcon } from '@heroicons/react/24/solid';
import { listFilesFromDrive, DriveFile } from '../services/driveService';
import DocumentViewer from './DocumentViewer';

// --- Helper Functions ---
const formatDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};
const formatDateToDisplay = (dateStr: string | Date): string => {
    const date = typeof dateStr === 'string' ? new Date(`${dateStr}T00:00:00`) : dateStr;
    return date.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
};
const formatTimeToAMPM = (time: string): string => {
    if (!time || !time.includes(':')) return '';
    const [hour, minute] = time.split(':').map(Number);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const formattedHour = hour % 12 || 12;
    return `${String(formattedHour).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${ampm}`;
};

// --- Reusable Modal ---
const Modal: React.FC<{ children?: React.ReactNode, onClose: () => void, title: string, maxWidth?: string }> = ({ children, onClose, title, maxWidth = 'max-w-2xl' }) => {
    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = 'auto'; };
    }, []);

    return ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
            <div className={`bg-surface/90 backdrop-blur-sm rounded-xl shadow-2xl w-full ${maxWidth} p-6 relative max-h-[90vh] flex flex-col`} onClick={e => e.stopPropagation()}>
                <h2 className="text-2xl font-bold text-text-primary mb-4 flex-shrink-0">{title}</h2>
                <button onClick={onClose} className="absolute top-4 right-4 text-text-secondary hover:text-primary transition-transform hover:rotate-90"><XMarkIcon className="w-6 h-6" /></button>
                <div className="overflow-y-auto pr-2 -mr-2 flex-grow">
                    {children}
                </div>
            </div>
        </div>,
        document.getElementById('popover-root')!
    );
};

// Calendar popover for date selection
const CalendarPopover: React.FC<{ currentDate: Date; onDateSelect: (date: Date) => void; onClose: () => void; }> = ({ currentDate, onDateSelect, onClose }) => {
    const [viewDate, setViewDate] = useState(currentDate);
    const startOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    const startDate = new Date(startOfMonth);
    startDate.setDate(startDate.getDate() - startDate.getDay());
    const days = Array.from({ length: 42 }).map((_, i) => {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + i);
        return date;
    });

    return (
        <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 bg-surface p-4 rounded-lg shadow-2xl border border-accent z-30">
            <div className="flex justify-between items-center mb-2">
                <button onClick={() => setViewDate(new Date(viewDate.setMonth(viewDate.getMonth() - 1)))} className="p-1 rounded-full hover:bg-accent"><ArrowLeftIcon className="w-4 h-4" /></button>
                <span className="font-semibold text-sm">{viewDate.toLocaleString('default', { month: 'long', year: 'numeric' })}</span>
                <button onClick={() => setViewDate(new Date(viewDate.setMonth(viewDate.getMonth() + 1)))} className="p-1 rounded-full hover:bg-accent"><ArrowRightIcon className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs text-text-secondary">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => <div key={d}>{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1 mt-1">
                {days.map((d, i) => {
                    const isCurrentMonth = d.getMonth() === viewDate.getMonth();
                    const isSelected = formatDate(d) === formatDate(currentDate);
                    return (<button key={i} onClick={() => onDateSelect(d)} className={`w-8 h-8 rounded-full text-xs transition-colors ${isSelected ? 'bg-primary text-white' : isCurrentMonth ? 'text-text-primary hover:bg-accent' : 'text-text-secondary/40 hover:bg-accent'}`}>
                        {d.getDate()}
                    </button>);
                })}
            </div>
        </div>
    );
};


// --- Form Modals ---
const LectureFormModal: React.FC<{
    onClose: () => void;
    onSave: (lecture: Omit<CoachingLecture, 'id' | 'type' | 'clearedDoubtIds'>) => void;
    initialLecture?: CoachingLecture;
}> = ({ onClose, onSave, initialLecture }) => {
    const { user } = useContext(UserContext);
    const [form, setForm] = useState({
        startTime: initialLecture?.startTime || '09:00',
        endTime: initialLecture?.endTime || '10:30',
        subject: initialLecture?.subject || 'Physics' as SubjectName,
        teacher: initialLecture?.teacher || '',
        category: initialLecture?.category || 'Combined' as CoachingLecture['category'],
        chapter: initialLecture?.chapter || '',
        subtopicsTaught: initialLecture?.subtopicsTaught || [] as string[],
        remarks: initialLecture?.remarks || '',
        rating: initialLecture?.rating || 3,
        homework: initialLecture?.homework || '',
        doubtsFromClass: initialLecture?.doubtsFromClass || '',
    });
    
    const chaptersForSubject = useMemo(() => {
        if (!user) return [];
        const subjectData = user.topics[form.subject.toLowerCase() as keyof typeof user.topics];
        return 'chapters' in subjectData ? subjectData.chapters : subjectData.sections.flatMap(s => s.chapters);
    }, [user, form.subject]);

    const subtopicsForChapter = useMemo(() => {
        return chaptersForSubject.find(c => c.name === form.chapter)?.majorTopics.flatMap(mt => mt.subtopics.map(st => st.name)) || [];
    }, [chaptersForSubject, form.chapter]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave(form);
    };

    const inputStyle = "w-full p-2 bg-background rounded-md text-text-secondary border border-accent focus:outline-none focus:ring-2 focus:ring-primary";

    return (
        <Modal onClose={onClose} title={initialLecture ? 'Edit Coaching Lecture' : 'Add Coaching Lecture'}>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                    <div><label className="text-sm font-medium">Start Time</label><input type="time" value={form.startTime} onChange={e => setForm({...form, startTime: e.target.value})} className={inputStyle} /></div>
                    <div><label className="text-sm font-medium">End Time</label><input type="time" value={form.endTime} onChange={e => setForm({...form, endTime: e.target.value})} className={inputStyle} /></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div><label className="text-sm font-medium">Subject</label><select value={form.subject} onChange={e => setForm({...form, subject: e.target.value as SubjectName, chapter: ''})} className={inputStyle}><option>Physics</option><option>Chemistry</option><option>Math</option></select></div>
                    <div><label className="text-sm font-medium">Category</label><select value={form.category} onChange={e => setForm({...form, category: e.target.value as any})} className={inputStyle}><option>Combined</option><option>Theory</option><option>Concepts</option><option>Questions</option><option>Doubt</option><option>Motivation/Strategies</option><option>Other</option></select></div>
                </div>
                <div>
                    <label className="text-sm font-medium">Teacher</label>
                    <select value={form.teacher} onChange={e => setForm(f => ({ ...f, teacher: e.target.value }))} className={inputStyle}>
                        <option value="">Select Teacher</option>
                        {user?.teachers.map(t => <option key={t.name} value={t.name}>{t.name}</option>)}
                    </select>
                </div>
                <div><label className="text-sm font-medium">Chapter</label><select value={form.chapter} onChange={e => setForm({...form, chapter: e.target.value, subtopicsTaught: []})} className={inputStyle}><option value="">Select Chapter</option>{chaptersForSubject.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}</select></div>
                 <div>
                    <label className="text-sm font-medium">Subtopics Taught</label>
                    <div className="max-h-32 overflow-y-auto grid grid-cols-2 gap-2 p-2 bg-background rounded-md border border-accent mt-1">
                        {subtopicsForChapter.map(st => (
                            <label key={st} className="flex items-center space-x-2 text-sm text-text-secondary cursor-pointer hover:text-primary">
                                <input 
                                    type="checkbox" 
                                    checked={form.subtopicsTaught.includes(st)} 
                                    onChange={e => {
                                        const checked = e.target.checked;
                                        setForm(f => ({ ...f, subtopicsTaught: checked ? [...f.subtopicsTaught, st] : f.subtopicsTaught.filter(s => s !== st)}));
                                    }}
                                    className="h-4 w-4 rounded bg-accent border-secondary text-primary-light focus:ring-primary"/>
                                <span>{st}</span>
                            </label>
                        ))}
                    </div>
                </div>
                <div><label className="text-sm font-medium">Remarks</label><textarea value={form.remarks} onChange={e => setForm({...form, remarks: e.target.value})} className={`${inputStyle} h-20`}></textarea></div>
                <div><label className="text-sm font-medium">Homework</label><textarea value={form.homework} onChange={e => setForm({...form, homework: e.target.value})} className={`${inputStyle} h-20`}></textarea></div>
                <div><label className="text-sm font-medium">New Doubts from Class</label><textarea placeholder="List any new questions that arose during the lecture..." value={form.doubtsFromClass} onChange={e => setForm({...form, doubtsFromClass: e.target.value})} className={`${inputStyle} h-20`}></textarea></div>
                <div>
                    <label className="text-sm font-medium">Rating</label>
                    <div className="flex items-center gap-1 mt-1">{[1, 2, 3, 4, 5].map(r => <button key={r} type="button" onClick={() => setForm({...form, rating: r})}><StarIcon className={`w-8 h-8 transition-colors ${form.rating >= r ? 'text-amber-400' : 'text-accent hover:text-amber-200'}`} /></button>)}</div>
                </div>
                <button type="submit" className="w-full bg-primary text-white py-2 rounded-md font-semibold">Save Lecture</button>
            </form>
        </Modal>
    )
};

const TestActivityFormModal: React.FC<{
    onClose: () => void;
    onSave: (activity: Omit<CoachingTestActivity, 'id' | 'type'>) => void;
    initialActivity?: CoachingTestActivity;
}> = ({ onClose, onSave, initialActivity }) => {
    const { user } = useContext(UserContext);
    const [form, setForm] = useState({
        startTime: initialActivity?.startTime || '09:00',
        endTime: initialActivity?.endTime || '12:00',
        testName: initialActivity?.testName || '',
        upcomingTestId: initialActivity?.upcomingTestId || null,
    });
    
    useEffect(() => {
        if(form.upcomingTestId){
            const test = user?.upcomingTests.find(t => t.id === form.upcomingTestId);
            if(test){
                setForm(f => ({...f, testName: test.name, startTime: test.time, endTime: '12:00' })) // default end time
            }
        }
    }, [form.upcomingTestId, user?.upcomingTests]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave({ ...form, testResultId: null });
    };

    const inputStyle = "w-full p-2 bg-background rounded-md text-text-secondary border border-accent";
    return (
        <Modal onClose={onClose} title={initialActivity ? "Edit Test" : "Add Test Activity"}>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div><label>Link to Upcoming Test (Optional)</label>
                    <select value={form.upcomingTestId || ''} onChange={e => setForm({...form, upcomingTestId: e.target.value})} className={inputStyle}>
                        <option value="">-- Select an upcoming test --</option>
                        {user?.upcomingTests.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                </div>
                <div><label>Test Name</label><input type="text" value={form.testName} onChange={e => setForm({...form, testName: e.target.value})} className={inputStyle} required /></div>
                <div className="grid grid-cols-2 gap-4">
                    <div><label>Start Time</label><input type="time" value={form.startTime} onChange={e => setForm({...form, startTime: e.target.value})} className={inputStyle} /></div>
                    <div><label>End Time</label><input type="time" value={form.endTime} onChange={e => setForm({...form, endTime: e.target.value})} className={inputStyle} /></div>
                </div>
                <button type="submit" className="w-full bg-primary text-white py-2 rounded-md font-semibold">Save Activity</button>
            </form>
        </Modal>
    );
};

const OtherActivityFormModal: React.FC<{
    onClose: () => void;
    onSave: (activity: Omit<CoachingOtherActivity, 'id' | 'type'>) => void;
    initialActivity?: CoachingOtherActivity;
}> = ({ onClose, onSave, initialActivity }) => {
    const [form, setForm] = useState({
        startTime: initialActivity?.startTime || '13:00',
        endTime: initialActivity?.endTime || '14:00',
        description: initialActivity?.description || '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave(form);
    };
    const inputStyle = "w-full p-2 bg-background rounded-md text-text-secondary border border-accent";
    return (
        <Modal onClose={onClose} title={initialActivity ? "Edit Activity" : "Add Other Activity"}>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div><label>Description</label><input type="text" value={form.description} onChange={e => setForm({...form, description: e.target.value})} className={inputStyle} required /></div>
                <div className="grid grid-cols-2 gap-4">
                    <div><label>Start Time</label><input type="time" value={form.startTime} onChange={e => setForm({...form, startTime: e.target.value})} className={inputStyle} /></div>
                    <div><label>End Time</label><input type="time" value={form.endTime} onChange={e => setForm({...form, endTime: e.target.value})} className={inputStyle} /></div>
                </div>
                <button type="submit" className="w-full bg-primary text-white py-2 rounded-md font-semibold">Save Activity</button>
            </form>
        </Modal>
    );
};

// --- New Components for Drive & Teachers ---

const DriveSettingsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const { user, updateUser } = useContext(UserContext);
    const [folderId, setFolderId] = useState(user?.driveFolderId || '');
    const [creds, setCreds] = useState(user?.driveServiceAccountCreds ? JSON.stringify(user.driveServiceAccountCreds, null, 2) : '');
    const [error, setError] = useState('');

    const handleSave = () => {
        setError('');
        let parsedCreds;
        try {
            parsedCreds = JSON.parse(creds);
            if (!parsedCreds.client_email || !parsedCreds.private_key) {
                throw new Error("Missing client_email or private_key");
            }
        } catch (e) {
            setError("Invalid Service Account JSON. Please check the format.");
            return;
        }

        updateUser({
            driveFolderId: folderId.trim(),
            driveServiceAccountCreds: parsedCreds
        });
        onClose();
    };

    return (
        <Modal onClose={onClose} title="Google Drive Integration Settings">
            <div className="space-y-4">
                <p className="text-sm text-text-secondary">Provide your Google Drive Folder ID and Service Account credentials to sync your documents.</p>
                <div>
                    <label className="font-semibold">Folder ID</label>
                    <input type="text" value={folderId} onChange={e => setFolderId(e.target.value)} placeholder="Enter Google Drive Folder ID" className="w-full p-2 mt-1 bg-background border border-accent rounded-md" />
                </div>
                <div>
                    <label className="font-semibold">Service Account JSON</label>
                    <textarea value={creds} onChange={e => setCreds(e.target.value)} placeholder='Paste your Service Account JSON here' className="w-full h-48 p-2 mt-1 bg-background border border-accent rounded-md font-mono text-xs"></textarea>
                </div>
                {error && <p className="text-sm text-danger">{error}</p>}
                <button onClick={handleSave} className="w-full bg-primary text-white py-2 rounded-md font-semibold">Save Settings</button>
            </div>
        </Modal>
    );
};

const CategorizeFileModal: React.FC<{ file: DriveFile, onClose: () => void }> = ({ file, onClose }) => {
    const { user, updateUser } = useContext(UserContext);
    const [form, setForm] = useState({
        subject: 'Other' as SubjectName | 'Other',
        chapter: '',
        type: 'Other' as Document['type'],
        description: ''
    });

    const chaptersForSubject = useMemo(() => {
        if (!user || form.subject === 'Other') return [];
        const subjectData = user.topics[form.subject.toLowerCase() as keyof typeof user.topics];
        return 'chapters' in subjectData ? subjectData.chapters.map(c => c.name) : subjectData.sections.flatMap(s => s.chapters).map(c => c.name);
    }, [user, form.subject]);
    
    const handleSave = () => {
        const newDocument: Document = {
            id: file.id,
            driveFileId: file.id,
            name: file.name,
            mimeType: file.mimeType,
            dateAdded: new Date().toISOString(),
            ...form
        };
        updateUser(prev => ({ ...prev!, documents: [...(prev!.documents || []), newDocument]}));
        onClose();
    };

    const inputStyle = "w-full p-2 bg-background rounded-md border border-accent";
    return (
        <Modal onClose={onClose} title={`Categorize: ${file.name}`}>
            <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label>Subject</label>
                        <select value={form.subject} onChange={e => setForm({...form, subject: e.target.value as any})} className={inputStyle}>
                            <option>Physics</option><option>Chemistry</option><option>Math</option><option>Other</option>
                        </select>
                    </div>
                    <div>
                        <label>Type</label>
                        <select value={form.type} onChange={e => setForm({...form, type: e.target.value as any})} className={inputStyle}>
                            <option>Notes</option><option>Test Paper</option><option>Question Bank</option><option>Other</option>
                        </select>
                    </div>
                </div>
                 <div>
                    <label>Chapter</label>
                    <select value={form.chapter} onChange={e => setForm({...form, chapter: e.target.value})} className={inputStyle} disabled={form.subject === 'Other'}>
                        <option value="">Select Chapter (optional)</option>
                        {chaptersForSubject.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>
                <div><label>Description</label><textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} className={`${inputStyle} h-20`}></textarea></div>
                <button onClick={handleSave} className="w-full bg-primary text-white py-2 rounded-md font-semibold">Save Document</button>
            </div>
        </Modal>
    );
};

const TeacherManagerModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const { user, updateUser } = useContext(UserContext);
    const [name, setName] = useState('');
    const [photoUrl, setPhotoUrl] = useState('');
    const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);

    const driveImageFiles = useMemo(() => {
        return user?.documents.filter(doc => doc.mimeType.startsWith('image/')) || [];
    }, [user?.documents]);

    const handleSave = () => {
        if (!name.trim()) return;
        const teacherData: Teacher = { name: name.trim(), photoUrl };
        
        if (editingTeacher) {
            updateUser(prev => ({ ...prev!, teachers: prev!.teachers.map(t => t.name === editingTeacher.name ? teacherData : t) }));
        } else {
            if (user?.teachers.some(t => t.name === name.trim())) {
                alert("A teacher with this name already exists.");
                return;
            }
            updateUser(prev => ({ ...prev!, teachers: [...prev!.teachers, teacherData] }));
        }
        
        setName('');
        setPhotoUrl('');
        setEditingTeacher(null);
    };

    const handleEdit = (teacher: Teacher) => {
        setEditingTeacher(teacher);
        setName(teacher.name);
        setPhotoUrl(teacher.photoUrl);
    };

    const handleDelete = (teacherName: string) => {
        if (window.confirm(`Are you sure you want to delete ${teacherName}?`)) {
            updateUser(prev => ({ ...prev!, teachers: prev!.teachers.filter(t => t.name !== teacherName) }));
        }
    };
    
    const inputStyle = "w-full p-2 bg-background rounded-md border border-accent";

    return (
        <Modal onClose={onClose} title="Manage Teachers">
            <div className="space-y-4">
                <div className="bg-background p-4 rounded-lg border border-accent">
                    <h3 className="text-lg font-semibold mb-2">{editingTeacher ? 'Edit Teacher' : 'Add New Teacher'}</h3>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <input type="text" placeholder="Teacher's Name" value={name} onChange={e => setName(e.target.value)} className={inputStyle} />
                        <select value={photoUrl} onChange={e => setPhotoUrl(e.target.value)} className={inputStyle}>
                            <option value="">Select Photo (Optional)</option>
                            {driveImageFiles.map(img => <option key={img.id} value={img.driveFileId}>{img.name}</option>)}
                        </select>
                        <button onClick={handleSave} className="px-4 py-2 bg-primary text-white rounded-md font-semibold">{editingTeacher ? 'Update' : 'Add'}</button>
                        {editingTeacher && <button onClick={() => { setEditingTeacher(null); setName(''); setPhotoUrl(''); }} className="px-4 py-2 bg-accent rounded-md">Cancel</button>}
                    </div>
                     {driveImageFiles.length === 0 && <p className="text-xs text-text-secondary mt-1">Sync image files from your Drive to select a photo.</p>}
                </div>
                <div>
                    <h3 className="text-lg font-semibold mb-2">Teacher List</h3>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                        {user?.teachers.map(teacher => (
                            <div key={teacher.name} className="flex items-center justify-between p-2 bg-background rounded-md">
                                <div className="flex items-center gap-3">
                                    <img src={teacher.photoUrl ? `https://lh3.googleusercontent.com/d/${teacher.photoUrl}` : 'https://via.placeholder.com/40'} alt={teacher.name} className="w-10 h-10 rounded-full object-cover bg-accent" />
                                    <span className="font-semibold">{teacher.name}</span>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => handleEdit(teacher)} className="p-2 hover:bg-accent rounded-full"><PencilIcon className="w-5 h-5"/></button>
                                    <button onClick={() => handleDelete(teacher.name)} className="p-2 hover:bg-accent rounded-full"><TrashIcon className="w-5 h-5 text-danger"/></button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </Modal>
    )
};

const MAIN_TABS = {
    LOG: 'Daily Log',
    DOCS: 'Document Archive',
};

export const CoachingLog: React.FC = () => {
    const { user, updateUser } = useContext(UserContext);
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [isCalendarOpen, setIsCalendarOpen] = useState(false);

    const [modalState, setModalState] = useState<{ type: 'lecture' | 'test' | 'other' | null, activity?: CoachingLogActivity }>({ type: null });
    
    // States for Document Archive
    const [isDriveSettingsOpen, setIsDriveSettingsOpen] = useState(false);
    const [isLoadingDrive, setIsLoadingDrive] = useState(false);
    const [driveSyncError, setDriveSyncError] = useState('');
    const [uncategorizedFiles, setUncategorizedFiles] = useState<DriveFile[]>([]);
    const [fileToCategorize, setFileToCategorize] = useState<DriveFile | null>(null);
    const [documentToView, setDocumentToView] = useState<Document | null>(null);

    // State for Teacher Management
    const [isTeacherManagerOpen, setIsTeacherManagerOpen] = useState(false);
    
    const selectedDateString = useMemo(() => formatDate(selectedDate), [selectedDate]);
    const currentLog = useMemo((): CoachingLogType | undefined => user?.coachingLogs.find(log => log.date === selectedDateString), [user?.coachingLogs, selectedDateString]);

    const handleUpdateLog = (updatedLog: CoachingLogType) => {
        updateUser(prev => ({
            ...prev!,
            coachingLogs: prev!.coachingLogs.filter(l => l.date !== selectedDateString).concat(updatedLog)
        }));
    };
    
    const handleSaveActivity = (activityData: Omit<CoachingLogActivity, 'id' | 'type'>) => {
        const id = modalState.activity ? modalState.activity.id : Date.now().toString();
        
        let newActivity: CoachingLogActivity;

        if(modalState.type === 'lecture') {
            newActivity = { ...(activityData as any), type: modalState.type!, id, clearedDoubtIds: initialLecture?.clearedDoubtIds || [] };
        } else {
            newActivity = { ...(activityData as any), type: modalState.type!, id };
        }


        const updatedActivities = modalState.activity
            ? currentLog!.activities.map(a => a.id === id ? newActivity : a)
            : [...(currentLog?.activities || []), newActivity];
        
        const updatedLog = {
            date: selectedDateString,
            activities: updatedActivities.sort((a,b) => a.startTime.localeCompare(b.startTime)),
            motivation: currentLog?.motivation || 3
        };

        handleUpdateLog(updatedLog);

        // --- Side Effects ---
        if(newActivity.type === 'lecture'){
            const lectureActivity = newActivity as CoachingLecture;
            // Add new doubts from class to the main Doubt Journal
            if(lectureActivity.doubtsFromClass) {
                const newDoubts: Doubt[] = lectureActivity.doubtsFromClass.split('\n').filter(d => d.trim() !== '').map(d => ({
                     id: Date.now().toString() + d.slice(0, 5), 
                     subject: lectureActivity.subject, 
                     topic: lectureActivity.chapter, 
                     description: d.trim(), 
                     date: selectedDateString, 
                     status: 'Still Confusing', 
                     context: `From ${lectureActivity.teacher}'s class`
                }));
                 if (newDoubts.length > 0) {
                    updateUser(prev => ({...prev!, doubts: [...prev!.doubts, ...newDoubts]}));
                }
            }
            
            // Add homework to today's daily plan
            if(lectureActivity.homework){
                const task: DailyPlanTask = { id: `hw-${lectureActivity.id}`, text: `HW from ${lectureActivity.teacher}: ${lectureActivity.homework}`, status: 'Pending' };
                 updateUser(prev => {
                    if(!prev) return prev;
                    let plan = prev.dailyPlans.find(p => p.date === selectedDateString);
                    if(plan) {
                        if(!plan.tasks.some(t => t.id === task.id)) plan.tasks.push(task);
                    } else {
                        plan = { date: selectedDateString, subjectPlans: { Physics:[], Chemistry:[], Math:[]}, schedule:[], tasks: [task], isReviewed: false, wakeUpTime:'06:00', sleepTime: '23:00', questionsSolved: [], dailyMood: null };
                        prev.dailyPlans.push(plan);
                    }
                    return {...prev};
                });
            }
            // Update topic coaching status
            updateUser(prev => {
                if(!prev) return prev;
                const subjectKey = lectureActivity.subject.toLowerCase() as keyof typeof prev.topics;
                const subjectData = prev.topics[subjectKey];
                const chapters = 'chapters' in subjectData ? subjectData.chapters : subjectData.sections.flatMap(s => s.chapters);
                const chapter = chapters.find(c => c.name === lectureActivity.chapter);
                if(chapter){
                    chapter.coachingStatus = TopicStatus.InProgress;
                    lectureActivity.subtopicsTaught.forEach(taughtSubtopic => {
                        chapter.majorTopics.forEach(mt => {
                            const subtopic = mt.subtopics.find(st => st.name === taughtSubtopic);
                            if(subtopic) subtopic.coachingStatus = TopicStatus.Completed;
                        });
                    });
                }
                return {...prev};
            });
        }
        setModalState({ type: null });
    };

    const handleDeleteActivity = (activityId: string) => {
        if (!currentLog || !window.confirm("Are you sure you want to delete this activity?")) return;
        const updatedActivities = currentLog.activities.filter(a => a.id !== activityId);
        handleUpdateLog({ ...currentLog, activities: updatedActivities });
    };

    const handleSyncDrive = async () => {
        if (!user?.driveFolderId || !user?.driveServiceAccountCreds) {
            setDriveSyncError("Please configure Google Drive settings first.");
            return;
        }
        setIsLoadingDrive(true);
        setDriveSyncError('');
        try {
            const files = await listFilesFromDrive(user.driveServiceAccountCreds, user.driveFolderId);
            const categorizedIds = new Set(user.documents.map(d => d.driveFileId));
            setUncategorizedFiles(files.filter(f => !categorizedIds.has(f.id)));
        } catch (error: any) {
            setDriveSyncError(error.message || "Failed to sync files.");
        } finally {
            setIsLoadingDrive(false);
        }
    };
    
    const sortedActivities = useMemo(() => currentLog?.activities.slice().sort((a,b) => a.startTime.localeCompare(b.startTime)), [currentLog]);
    const initialLecture = modalState.activity as CoachingLecture;

    return (
        <div className="space-y-6">
            {/* All modals here */}
            {modalState.type === 'lecture' && <LectureFormModal onClose={() => setModalState({ type: null })} onSave={handleSaveActivity as any} initialLecture={modalState.activity as CoachingLecture} />}
            {modalState.type === 'test' && <TestActivityFormModal onClose={() => setModalState({ type: null })} onSave={handleSaveActivity as any} initialActivity={modalState.activity as CoachingTestActivity} />}
            {modalState.type === 'other' && <OtherActivityFormModal onClose={() => setModalState({ type: null })} onSave={handleSaveActivity as any} initialActivity={modalState.activity as CoachingOtherActivity} />}
            {documentToView && <DocumentViewer document={documentToView} onClose={() => setDocumentToView(null)} />}
            {isDriveSettingsOpen && <DriveSettingsModal onClose={() => setIsDriveSettingsOpen(false)} />}
            {fileToCategorize && <CategorizeFileModal file={fileToCategorize} onClose={() => setFileToCategorize(null)} />}
            {isTeacherManagerOpen && <TeacherManagerModal onClose={() => setIsTeacherManagerOpen(false)} />}
            
            <div className="flex items-center space-x-3">
                <BuildingLibraryIcon className="w-10 h-10 text-primary" />
                <h1 className="text-3xl font-bold text-text-primary">Coaching Log</h1>
            </div>
            
             <div className="bg-surface p-2 rounded-xl shadow-md border-2 border-primary flex justify-between items-center relative">
                <button onClick={() => setSelectedDate(d => {const prev = new Date(d); prev.setDate(d.getDate() - 1); return prev;})} className="p-2 rounded-full hover:bg-accent"><ArrowLeftIcon className="w-5 h-5"/></button>
                <button onClick={() => setIsCalendarOpen(c => !c)} className="text-lg font-bold text-text-primary flex items-center gap-2"><CalendarDaysIcon className="w-6 h-6"/><span>{formatDateToDisplay(selectedDate)}</span></button>
                <button onClick={() => setSelectedDate(d => {const next = new Date(d); next.setDate(d.getDate() + 1); return next;})} className="p-2 rounded-full hover:bg-accent"><ArrowRightIcon className="w-5 h-5"/></button>
                {isCalendarOpen && <CalendarPopover currentDate={selectedDate} onDateSelect={(d) => { setSelectedDate(d); setIsCalendarOpen(false); }} onClose={() => setIsCalendarOpen(false)} />}
             </div>
             
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                    <div className="bg-surface p-6 rounded-xl shadow-md border-2 border-primary">
                         <div className="flex justify-between items-center mb-4">
                            <h3 className="text-xl font-bold">Daily Log</h3>
                             <div className="flex gap-2">
                                <button onClick={() => setModalState({ type: 'lecture' })} className="p-2 text-sm bg-primary/20 text-primary rounded-md font-semibold hover:bg-primary/30">Lecture</button>
                                <button onClick={() => setModalState({ type: 'test' })} className="p-2 text-sm bg-primary/20 text-primary rounded-md font-semibold hover:bg-primary/30">Test</button>
                                <button onClick={() => setModalState({ type: 'other' })} className="p-2 text-sm bg-primary/20 text-primary rounded-md font-semibold hover:bg-primary/30">Other</button>
                            </div>
                        </div>
                        <div className="space-y-3">
                            {sortedActivities?.map(act => (
                                <div key={act.id} className="bg-background p-3 rounded-lg flex justify-between items-start">
                                    <div>
                                        <p className="font-semibold text-text-primary">{act.type === 'lecture' ? `${act.subject}: ${act.chapter}` : act.type === 'test' ? `Test: ${act.testName}` : act.description}</p>
                                        <p className="text-sm text-text-secondary">{formatTimeToAMPM(act.startTime)} - {formatTimeToAMPM(act.endTime)}</p>
                                        {act.type === 'lecture' && <p className="text-sm text-text-secondary">by {act.teacher}</p>}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button onClick={() => setModalState({ type: act.type, activity: act })} className="p-1 hover:bg-accent rounded-full"><PencilIcon className="w-4 h-4 text-text-secondary"/></button>
                                        <button onClick={() => handleDeleteActivity(act.id)} className="p-1 hover:bg-accent rounded-full"><TrashIcon className="w-4 h-4 text-danger"/></button>
                                    </div>
                                </div>
                            ))}
                             {(!sortedActivities || sortedActivities.length === 0) && <p className="text-center text-text-secondary py-8">No activities logged for this day.</p>}
                        </div>
                    </div>
                     <div className="bg-surface p-6 rounded-xl shadow-md border-2 border-primary">
                        <label className="text-lg font-bold">Motivation after coaching</label>
                        <div className="flex items-center gap-4 mt-2">
                            <span className="text-2xl">😞</span>
                            <input
                                id="motivation-slider"
                                type="range" min="1" max="5" step="1"
                                value={currentLog?.motivation || 3}
                                onChange={e => handleUpdateLog({ ...currentLog, date: selectedDateString, activities: currentLog?.activities || [], motivation: parseInt(e.target.value)})}
                                className="w-full h-2 bg-accent rounded-lg appearance-none cursor-pointer"
                            />
                             <span className="text-2xl">😄</span>
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-1 space-y-4">
                     <div className="bg-surface p-4 rounded-xl border-2 border-primary">
                        <div className="flex flex-col sm:flex-row justify-between items-center mb-2 gap-2">
                            <h3 className="text-xl font-bold">Document Archive</h3>
                            <div className="flex gap-2 flex-wrap justify-end">
                                 <button onClick={() => setIsTeacherManagerOpen(true)} className="flex items-center gap-1 p-2 text-xs bg-accent rounded-md font-semibold hover:bg-gray-300"><UserGroupIcon className="w-4 h-4"/>Manage Teachers</button>
                                 <button onClick={() => setIsDriveSettingsOpen(true)} className="flex items-center gap-1 p-2 text-xs bg-accent rounded-md font-semibold hover:bg-gray-300"><Cog6ToothIcon className="w-4 h-4"/>Settings</button>
                                 <button onClick={handleSyncDrive} disabled={isLoadingDrive} className="flex items-center gap-1 p-2 text-xs bg-primary/20 text-primary rounded-md font-semibold hover:bg-primary/30 disabled:opacity-50">
                                    {isLoadingDrive ? <ArrowPathIcon className="w-4 h-4 animate-spin"/> : <ArrowPathIcon className="w-4 h-4"/>}
                                    Sync
                                 </button>
                            </div>
                        </div>
                        {driveSyncError && <p className="text-danger text-center text-sm">{driveSyncError}</p>}
                        
                        {uncategorizedFiles.length > 0 && <div className="p-3 bg-background border border-accent rounded-xl space-y-2 mt-2">
                            <h4 className="font-bold text-text-primary text-sm">New Files to Categorize</h4>
                            {uncategorizedFiles.slice(0, 5).map(file => (
                                <div key={file.id} className="flex justify-between items-center bg-surface p-2 rounded">
                                    <span className="text-sm truncate pr-2">{file.name}</span>
                                    <button onClick={() => setFileToCategorize(file)} className="text-xs bg-primary text-white px-2 py-1 rounded flex-shrink-0">Categorize</button>
                                </div>
                            ))}
                        </div>}

                        <div className="mt-4">
                            <h4 className="text-base font-bold mb-2">My Documents</h4>
                            <div className="space-y-2 max-h-96 overflow-y-auto">
                                {user?.documents.map(doc => (
                                    <div key={doc.id} onClick={() => setDocumentToView(doc)} className="bg-background p-3 rounded-lg border border-accent hover:border-primary cursor-pointer">
                                        <p className="font-bold truncate text-text-primary">{doc.name}</p>
                                        <p className="text-xs text-text-secondary">{doc.subject} &bull; {doc.chapter || 'General'}</p>
                                        <span className="text-xs bg-accent px-2 py-0.5 rounded-full mt-1 inline-block text-text-secondary">{doc.type}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                     </div>
                </div>
            </div>
        </div>
    );
};
