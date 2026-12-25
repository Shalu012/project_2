import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles, LockKeyhole, LogOut, Plus, Trash2, CheckCircle2,
  Gift, Clock3, Send, Heart, CalendarDays, Eye, EyeOff, WandSparkles,
  Pencil, Users, MessageCircleHeart, PartyPopper, RotateCcw, ChevronDown, Bell
} from "lucide-react";
import { supabase } from "./supabase";

const NEW_YEAR = "2027-01-01";
const PARTICIPANT_NAME = "Likhitha";
const SYNC_LOADER_STORAGE_KEY = "bond_sync_loader_shown_v1";
const DEFAULT_MEDIA = "video_1.mp4";
const MEDIA_STORAGE_KEY = "activeHeroMedia";
const MEDIA_PRESETS = [
  { file: DEFAULT_MEDIA, label: "Walk with Pets (Default)" },
  { file: "video_2.mp4", label: "Upcoming daily option", disabled: true },
  { file: "video_3.mp4", label: "Upcoming daily option", disabled: true }
];
const todayInIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const dateLabel = (value) => new Date(`${value}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const localDateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const loginDateTime = value => new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
  timeZone: "Asia/Kolkata", timeZoneName: "short"
}).format(new Date(value));

function getLoginClientDetails() {
  const agent = navigator.userAgent;
  const browsers = [
    [/SamsungBrowser\//, "Samsung Internet"],
    [/Edg\//, "Edge"],
    [/OPR\//, "Opera"],
    [/Firefox\//, "Firefox"],
    [/(Chrome|CriOS)\//, "Chrome"],
    [/Safari\//, "Safari"]
  ];
  const browser = browsers.find(([pattern]) => pattern.test(agent))?.[1] ?? "Other";
  const os = /Windows NT/.test(agent) ? "Windows"
    : /Android/.test(agent) ? "Android"
      : /iPhone|iPad|iPod/.test(agent) ? "iOS"
        : /Mac OS X/.test(agent) ? "macOS"
          : /Linux/.test(agent) ? "Linux" : "Other";
  return { browser_name: browser, os_name: os };
}

const starterTasks = [
  { id: "starter-1", title: "A little trip down memory lane", prompt: "What is one moment from this year that still makes you smile?", task_date: "2026-12-26", task_type: "text", options: [] },
  { id: "starter-2", title: "Your perfect kind of day", prompt: "If you had a completely free day, which would you choose?", task_date: "2026-12-27", task_type: "mcq", options: ["A cosy day at home", "A spontaneous little trip", "Exploring a new café or place", "A day with friends and family"] },
  { id: "starter-3", title: "A wish for the year ahead", prompt: "What is one little thing you hope to make time for in the new year?", task_date: "2026-12-28", task_type: "text", options: [] }
];

function Atmosphere() {
  return <div className="atmosphere new-year-atmosphere" aria-hidden="true">{Array.from({ length: 34 }, (_, index) =>
    <i key={index} style={{
      left: `${(index * 37) % 100}%`,
      fontSize: `${8 + (index % 4) * 3}px`,
      animationDelay: `${(index % 12) * -1.35}s`,
      animationDuration: `${13 + (index % 8) * 2}s`,
      opacity: .1 + (index % 4) * .035,
      "--snow-drift": `${((index % 5) - 2) * 18}px`
    }}>{index % 3 === 0 ? "✦" : index % 3 === 1 ? "✧" : "·"}</i>
  )}</div>;
}
function Brand() {
  return <div className="brand"><div className="brand-mark"><Gift size={20} /></div><div><span>THE LITTLE</span><strong>SWEET MYSTERY</strong></div></div>;
}
function SyncLoadingOverlay({ fading, onVideoError }) {
  return <div className={`sync-loader-overlay${fading ? " is-fading" : ""}`} role="status" aria-label="Good bond syncing">
    <div className="sync-loader-content">
      <div className="sync-loader-media"><video src="/media/video_2.mp4" autoPlay loop muted playsInline onError={onVideoError} /></div>
      <p>Good bond syncing…</p>
    </div>
  </div>;
}
function App() {
  const [tasks, setTasks] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [questionsExpanded, setQuestionsExpanded] = useState(true);
  const [showPreviousMoments, setShowPreviousMoments] = useState(false);
  const [showPreviousQuestions, setShowPreviousQuestions] = useState(false);
  const [user, setUser] = useState(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [role, setRole] = useState("participant");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loginLogs, setLoginLogs] = useState([]);
  const [unreadLoginCount, setUnreadLoginCount] = useState(0);
  const [loginNotificationsOpen, setLoginNotificationsOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [question, setQuestion] = useState("");
  const [selected, setSelected] = useState("");
  const [editing, setEditing] = useState(null);
  const [showNewYearNote, setShowNewYearNote] = useState(true);
  const [syncLoaderVisible, setSyncLoaderVisible] = useState(false);
  const [syncLoaderFading, setSyncLoaderFading] = useState(false);
  const syncLoaderStartedRef = useRef(false);
  const syncLoaderMinimumElapsedRef = useRef(false);
  const syncLoaderLoadCompleteRef = useRef(false);
  const syncLoaderDismissedRef = useRef(false);
  const syncLoaderMountedRef = useRef(false);
  const [activeMedia, setActiveMedia] = useState(() => {
    const savedMedia = window.localStorage.getItem(MEDIA_STORAGE_KEY);
    return MEDIA_PRESETS.some(preset => preset.file === savedMedia && !preset.disabled) ? savedMedia : DEFAULT_MEDIA;
  });
  const [draft, setDraft] = useState({ title: "", prompt: "", task_date: todayInIndia(), task_type: "text", options: ["", "", "", ""] });

  function dismissSyncLoader(force = false) {
    if (syncLoaderDismissedRef.current) return;
    if (!force && !(syncLoaderMinimumElapsedRef.current && syncLoaderLoadCompleteRef.current)) return;
    syncLoaderDismissedRef.current = true;
    if (syncLoaderMountedRef.current) {
      setSyncLoaderFading(true);
      window.setTimeout(() => {
        if (syncLoaderMountedRef.current) setSyncLoaderVisible(false);
      }, 350);
    }
  }

  useEffect(() => {
    syncLoaderMountedRef.current = true;
    return () => { syncLoaderMountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    if (!dataLoading) {
      if (syncLoaderStartedRef.current && !syncLoaderDismissedRef.current) {
        syncLoaderLoadCompleteRef.current = true;
        dismissSyncLoader();
      }
      return;
    }
    if (syncLoaderStartedRef.current) return;

    syncLoaderStartedRef.current = true;
    if (window.sessionStorage.getItem(SYNC_LOADER_STORAGE_KEY) === "1") {
      syncLoaderDismissedRef.current = true;
      return;
    }
    window.sessionStorage.setItem(SYNC_LOADER_STORAGE_KEY, "1");
    syncLoaderMinimumElapsedRef.current = false;
    syncLoaderLoadCompleteRef.current = false;
    syncLoaderDismissedRef.current = false;
    setSyncLoaderFading(false);
    setSyncLoaderVisible(true);

    window.setTimeout(() => {
      syncLoaderMinimumElapsedRef.current = true;
      dismissSyncLoader();
    }, 5500);
    window.setTimeout(() => dismissSyncLoader(true), 6100);
  }, [user?.id, dataLoading]);

  useEffect(() => {
    window.localStorage.setItem(MEDIA_STORAGE_KEY, activeMedia);
  }, [activeMedia]);

  useEffect(() => {
    let active = true;

    async function applySession(session) {
      if (!session) {
        if (active) setUser(null);
        return;
      }
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("display_name, role")
        .eq("id", session.user.id)
        .single();
      if (!active) return;
      if (profileError) {
        setError(`Could not load your account profile: ${profileError.message}`);
        setUser(null);
        return;
      }
      setUser({ id: session.user.id, name: profile.role === "participant" ? PARTICIPANT_NAME : profile.display_name, role: profile.role });
    }

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(`Could not restore your sign-in: ${sessionError.message}`);
      else void applySession(data.session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      Promise.resolve().then(() => applySession(session));
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setTasks([]);
      setAnswers([]);
      setQuestions([]);
      return;
    }
    let active = true;

    async function refreshQuestions() {
      const { data, error: questionError } = await supabase
        .from("questions")
        .select("id, participant_id, question, reply, replied_at, submitted_at, profiles!questions_participant_id_fkey(display_name)")
        .order("submitted_at", { ascending: false });
      if (questionError) throw questionError;
      if (!active) return;
      setQuestions(data.map(item => ({
        ...item,
        participant: PARTICIPANT_NAME
      })));
    }

    async function refreshAnswers() {
      const { data, error: answerError } = await supabase
        .from("answers")
        .select("id, task_id, participant_id, answer, submitted_at, tasks!answers_task_id_fkey(title, task_date), profiles!answers_participant_id_fkey(display_name)")
        .order("submitted_at", { ascending: false });
      if (answerError) throw answerError;
      if (!active) return;
      setAnswers(data.map(item => ({
        ...item,
        title: item.tasks?.title ?? "Deleted task",
        task_date: item.tasks?.task_date ?? "",
        participant: PARTICIPANT_NAME
      })));
    }

    async function loadData() {
      setDataLoading(true);
      const { data: taskRows, error: taskError } = await supabase
        .from("tasks")
        .select("*")
        .order("task_date", { ascending: true });
      if (taskError) throw taskError;

      const answerResult = await supabase.from("answers")
        .select("id, task_id, participant_id, answer, submitted_at, profiles!answers_participant_id_fkey(display_name)");
      if (answerResult.error) throw answerResult.error;
      await refreshQuestions();

      const taskById = new Map(taskRows.map(task => [task.id, task]));
      if (!active) return;
      setTasks(taskRows);
      setAnswers(answerResult.data.map(item => ({
        ...item,
        title: taskById.get(item.task_id)?.title ?? "Deleted task",
        task_date: taskById.get(item.task_id)?.task_date ?? "",
        participant: PARTICIPANT_NAME
      })));
    }

    loadData()
      .catch(loadError => { if (active) setError(`Could not load Supabase data: ${loadError.message}`); })
      .finally(() => { if (active) setDataLoading(false); });
    const refreshTimer = window.setInterval(() => {
      Promise.all([refreshQuestions(), refreshAnswers()])
        .catch(loadError => { if (active) setError(`Could not refresh submissions: ${loadError.message}`); });
    }, 15000);
    const handleFocus = () => {
      Promise.all([refreshQuestions(), refreshAnswers()])
        .catch(loadError => { if (active) setError(`Could not refresh submissions: ${loadError.message}`); });
    };
    window.addEventListener("focus", handleFocus);
    return () => {
      active = false;
      window.clearInterval(refreshTimer);
      window.removeEventListener("focus", handleFocus);
    };
  }, [user?.id]);

  const today = todayInIndia();
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (!isAdmin) {
      setLoginLogs([]);
      setUnreadLoginCount(0);
      setLoginNotificationsOpen(false);
      return;
    }

    let active = true;
    let refreshTimer;
    async function refreshLoginLogs() {
      const [logsResult, unreadResult] = await Promise.all([
        supabase.from("login_logs")
          .select("id, browser_name, os_name, logged_at, read_at")
          .order("logged_at", { ascending: false })
          .limit(5),
        supabase.from("login_logs")
          .select("id", { count: "exact", head: true })
          .is("read_at", null)
      ]);
      if (logsResult.error) throw logsResult.error;
      if (unreadResult.error) throw unreadResult.error;
      if (!active) return;
      setLoginLogs(logsResult.data);
      setUnreadLoginCount(unreadResult.count ?? 0);
    }
    const reportRefreshError = loadError => {
      if (active) setError(`Could not load login notifications: ${loadError.message}`);
    };
    const scheduleRefresh = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        refreshLoginLogs().catch(reportRefreshError);
      }, 100);
    };

    refreshLoginLogs().catch(reportRefreshError);
    const channel = supabase.channel("admin-login-notifications")
      .on("postgres_changes", { event: "*", schema: "public", table: "login_logs" }, scheduleRefresh)
      .subscribe(status => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          reportRefreshError({ message: `Realtime connection ${status.toLowerCase()}.` });
        }
      });

    return () => {
      active = false;
      window.clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [isAdmin]);

  const myAnswers = useMemo(() => answers.filter(item => item.participant_id === user?.id), [answers, user?.id]);
  const myQuestions = useMemo(() => questions.filter(item => item.participant_id === user?.id), [questions, user?.id]);
  const localToday = localDateKey(new Date());
  const todayAnswers = myAnswers.filter(item => item.task_date === localToday).sort((a, b) => b.task_date.localeCompare(a.task_date));
  const previousAnswers = myAnswers.filter(item => item.task_date !== localToday).sort((a, b) => b.task_date.localeCompare(a.task_date));
  const todayQuestions = myQuestions.filter(item => localDateKey(new Date(item.submitted_at)) === localToday).sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
  const previousQuestions = myQuestions.filter(item => localDateKey(new Date(item.submitted_at)) !== localToday).sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
  const groupQuestionThreads = entries => {
    const grouped = new Map();
    entries.forEach(item => {
      const date = localDateKey(new Date(item.submitted_at));
      if (!grouped.has(date)) grouped.set(date, []);
      grouped.get(date).push(item);
    });
    return [...grouped.entries()]
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .map(([date, items]) => ({ date, items: items.sort((a, b) => a.submitted_at.localeCompare(b.submitted_at)) }));
  };
  const todayQuestionThreads = groupQuestionThreads(todayQuestions);
  const previousQuestionThreads = groupQuestionThreads(previousQuestions);
  const renderQuestionThreads = threads => threads.map(({ date, items }) =>
    <article className="response question-day-thread" key={date}>
      <div className="response-head"><strong>{dateLabel(date)}</strong></div>
      {items.map(item => <div className="question-entry" key={item.id}>
        <p>{item.question}</p>
        {item.reply ? <div className="reply-note"><span className="eyebrow">REPLY FROM SECRET SANTA</span><p>{item.reply}</p></div> : <p className="reply-pending">Waiting for Secret Santa's reply.</p>}
      </div>)}
    </article>
  );
  const completedIds = new Set(myAnswers.map(item => item.task_id));
  const availableTasks = tasks.filter(task => task.task_date <= today).sort((a, b) => a.task_date.localeCompare(b.task_date));
  const todaysTask = availableTasks.find(task => task.task_date === today && !completedIds.has(task.id));
  const nextTask = tasks.filter(task => task.task_date > today).sort((a, b) => a.task_date.localeCompare(b.task_date))[0];
  const progress = tasks.length ? Math.round((myAnswers.length / tasks.length) * 100) : 0;

  async function signIn(event) {
    event.preventDefault();
    setError("");
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });
    if (signInError || !data.user) {
      setError("Those sign-in details don't match. Please check them and try again.");
      return;
    }
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("display_name, role")
      .eq("id", data.user.id)
      .single();
    if (profileError) {
      setError(`Could not load your account profile: ${profileError.message}`);
      await supabase.auth.signOut();
      return;
    }
    if (role !== profile.role) {
      setError(role === "admin" && profile.role === "participant"
        ? "This account is still a participant in Supabase. Run supabase/promote-admin.sql with this account's email, then sign in again."
        : `This account belongs to the ${profile.role} view. Please switch the role above.`);
      await supabase.auth.signOut();
      return;
    }
    if (profile.role === "participant") {
      const clientDetails = getLoginClientDetails();
      const { error: loginLogError } = await supabase.from("login_logs").insert({
        user_id: data.user.id,
        ...clientDetails
      });
      if (loginLogError) {
        setError(`Sign-in succeeded, but login activity could not be recorded: ${loginLogError.message}`);
      }
    }
    setUser({ id: data.user.id, name: profile.role === "participant" ? PARTICIPANT_NAME : profile.display_name, role: profile.role });
    setPassword("");
    setNotice("");
  }
  async function signOut() {
    const { error: signOutError } = await supabase.auth.signOut();
    setUser(null);
    setError(signOutError ? `Could not sign out: ${signOutError.message}` : "");
    setNotice("");
    setPassword("");
    setRole("participant");
    setEmail("");
  }
  async function toggleLoginNotifications() {
    const opening = !loginNotificationsOpen;
    setLoginNotificationsOpen(opening);
    if (!opening || !unreadLoginCount) return;
    const readAt = new Date().toISOString();
    const { error: readError } = await supabase.from("login_logs")
      .update({ read_at: readAt })
      .is("read_at", null);
    if (readError) {
      setError(`Could not mark login notifications as read: ${readError.message}`);
      return;
    }
    const { count, error: countError } = await supabase.from("login_logs")
      .select("id", { count: "exact", head: true })
      .is("read_at", null);
    if (countError) {
      setError(`Could not refresh unread login notifications: ${countError.message}`);
      return;
    }
    setLoginLogs(current => current.map(item => item.read_at ? item : { ...item, read_at: readAt }));
    setUnreadLoginCount(count ?? 0);
  }
  async function submitAnswer(event) {
    event.preventDefault();
    if (!todaysTask) return;
    const value = todaysTask.task_type === "mcq" ? selected : answer.trim();
    if (!value) return;
    const { data, error: submitError } = await supabase.from("answers").insert({
      task_id: todaysTask.id,
      participant_id: user.id,
      answer: value
    }).select("id, task_id, participant_id, answer, submitted_at").single();
    if (submitError) {
      setError(submitError.code === "23505" ? "You've already answered this daily surprise." : `Could not save your answer: ${submitError.message}`);
      return;
    }
    setAnswers(prev => [...prev, {
      ...data,
      title: todaysTask.title,
      task_date: todaysTask.task_date,
      participant: user.name
    }]);
    setAnswer("");
    setSelected("");
    setNotice("Your answer has been tucked safely into the New Year mailbox. ✨");
  }
  async function submitQuestion(event) {
    event.preventDefault();
    const value = question.trim();
    if (!value) return;
    const { data, error: submitError } = await supabase.from("questions").insert({
      participant_id: user.id,
      question: value
    }).select("id, participant_id, question, reply, replied_at, submitted_at").single();
    if (submitError) {
      setError(`Could not send your question: ${submitError.message}`);
      return;
    }
    setQuestions(prev => [...prev, { ...data, participant: user.name }]);
    setQuestion("");
    setNotice("Your question has been sent to Secret Santa.");
  }
  async function saveQuestionReply(event, questionId) {
    event.preventDefault();
    const currentQuestion = questions.find(item => item.id === questionId);
    const value = (replyDrafts[questionId] ?? currentQuestion?.reply ?? "").trim();
    if (!value) return setError("Write a reply before saving it.");
    const { data, error: replyError } = await supabase
      .from("questions")
      .update({ reply: value, replied_at: new Date().toISOString() })
      .eq("id", questionId)
      .select("id, participant_id, question, reply, replied_at, submitted_at")
      .single();
    if (replyError) return setError(`Could not save your reply: ${replyError.message}`);
    setQuestions(prev => prev.map(item => item.id === questionId ? { ...item, ...data } : item));
    setNotice("Your reply has been sent to Likhitha.");
  }
  async function deleteAnswer(answerId) {
    if (!window.confirm("Delete this answer? It will also disappear from Likhitha's dashboard.")) return;
    const { error: deleteError } = await supabase.from("answers").delete().eq("id", answerId);
    if (deleteError) return setError(`Could not delete the answer: ${deleteError.message}`);
    setAnswers(prev => prev.filter(item => item.id !== answerId));
    setNotice("The answer has been deleted.");
  }
  async function deleteQuestion(questionId) {
    if (!window.confirm("Delete this question and its reply? It will also disappear from Likhitha's dashboard.")) return;
    const { error: deleteError } = await supabase.from("questions").delete().eq("id", questionId);
    if (deleteError) return setError(`Could not delete the question: ${deleteError.message}`);
    setQuestions(prev => prev.filter(item => item.id !== questionId));
    setReplyDrafts(prev => Object.fromEntries(Object.entries(prev).filter(([id]) => id !== questionId)));
    setNotice("The question has been deleted.");
  }
  function resetDraft() {
    setDraft({ title: "", prompt: "", task_date: todayInIndia(), task_type: "text", options: ["", "", "", ""] });
    setEditing(null);
  }
  async function saveTask(event) {
    event.preventDefault();
    setError("");
    const payload = {
      title: draft.title.trim(), prompt: draft.prompt.trim(), task_date: draft.task_date,
      task_type: draft.task_type,
      options: draft.task_type === "mcq" ? draft.options.map(x => x.trim()).filter(Boolean) : []
    };
    if (!payload.title || !payload.prompt) return setError("Please add both a title and a question.");
    if (!payload.task_date || payload.task_date < today || payload.task_date > NEW_YEAR) return setError("Choose a date from today through New Year's Day.");
    if (payload.task_type === "mcq" && payload.options.length < 2) return setError("Add at least two answer choices.");
    if (editing) {
      const { data, error: saveError } = await supabase
        .from("tasks")
        .update(payload)
        .eq("id", editing)
        .select("*")
        .single();
      if (saveError) return setError(`Could not update the task: ${saveError.message}`);
      setTasks(prev => prev.map(task => task.id === editing ? data : task));
      setNotice("Your daily surprise has been updated.");
    } else {
      const { data, error: saveError } = await supabase
        .from("tasks")
        .insert({ ...payload, created_by: user.id })
        .select("*")
        .single();
      if (saveError) return setError(`Could not schedule the task: ${saveError.message}`);
      setTasks(prev => [...prev, data].sort((a, b) => a.task_date.localeCompare(b.task_date)));
      setNotice("A new little surprise has been scheduled.");
    }
    resetDraft();
  }
  function editTask(task) {
    setEditing(task.id);
    setDraft({ title: task.title, prompt: task.prompt, task_date: task.task_date, task_type: task.task_type, options: task.task_type === "mcq" ? [...task.options, "", "", "", ""].slice(0, 4) : ["", "", "", ""] });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function deleteTask(id) {
    if (!window.confirm("Delete this task and its saved response?")) return;
    const { error: deleteError } = await supabase.from("tasks").delete().eq("id", id);
    if (deleteError) return setError(`Could not delete the task: ${deleteError.message}`);
    setTasks(prev => prev.filter(task => task.id !== id));
    setAnswers(prev => prev.filter(item => item.task_id !== id));
    setNotice("The task has been removed.");
  }
  async function clearDemoData() {
    if (!window.confirm("Delete all tasks, answers, and questions, then restore the starter tasks?")) return;
    const { error: questionError } = await supabase
      .from("questions")
      .delete()
      .gte("submitted_at", "1970-01-01T00:00:00Z");
    if (questionError) return setError(`Could not clear questions: ${questionError.message}`);
    const { error: taskError } = await supabase
      .from("tasks")
      .delete()
      .gte("task_date", "1900-01-01");
    if (taskError) return setError(`Could not clear tasks: ${taskError.message}`);
    const starterRows = starterTasks.map(({ id, ...task }) => ({ ...task, created_by: user.id }));
    const { data, error: seedError } = await supabase.from("tasks").insert(starterRows).select("*");
    if (seedError) return setError(`Could not restore starter tasks: ${seedError.message}`);
    setTasks(data.sort((a, b) => a.task_date.localeCompare(b.task_date)));
    setAnswers([]);
    setQuestions([]);
    resetDraft();
    setNotice("Starter tasks have been restored and previous submissions cleared.");
  }

  if (!user) return <><Atmosphere /><main className="auth-shell new-year-theme"><Brand /><section className="auth-card">
    <div className="eyebrow"><Sparkles size={14} /> A PRIVATE NEW YEAR EXPERIENCE</div>
    <h1>A little mystery,<br /><em>just for you.</em></h1>
    <p className="muted">One thoughtful question. One tiny adventure. A new surprise every day through New Year's Day.</p>
    <div className="role-switch" aria-label="Choose login role">
      <button className={role === "participant" ? "active" : ""} onClick={() => { setRole("participant"); setError(""); }}>Likhitha</button>
      <button className={role === "admin" ? "active" : ""} onClick={() => { setRole("admin"); setError(""); }}>Secret Santa</button>
    </div>
    <form onSubmit={signIn} className="stack">
      <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
      <label>Password<span className="password-wrap"><input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} required /><button type="button" className="eye" onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
      <button className="primary full" type="submit">Enter the mystery <Sparkles size={16} /></button>
    </form>
    {error && <p className="error">{error}</p>}
    <div className="auth-foot"><LockKeyhole size={13} /> Sign-in secured by Supabase.</div>
    <p className="login-audit-disclosure">Likhitha's login time and broad browser/OS category are recorded and visible to the admin.</p>
  </section><footer>MADE OF MOMENTS & NEW BEGINNINGS</footer></main></>;

  return <><Atmosphere /><div className="app new-year-theme">
    <header className="topbar"><Brand /><div className="top-actions"><span className="signed">{isAdmin ? "SECRET SANTA WORKSHOP" : ""}</span>{isAdmin && <div className="notification-wrap">
      <button className="icon-btn notification-trigger" type="button" aria-label={unreadLoginCount ? `Login notifications, ${unreadLoginCount} unread` : "Login notifications"} aria-expanded={loginNotificationsOpen} aria-controls="login-notifications" onClick={toggleLoginNotifications}>
        <Bell size={17} />{unreadLoginCount > 0 && <span className="notification-badge">{unreadLoginCount}</span>}
      </button>
      {loginNotificationsOpen && <div className="notification-menu" id="login-notifications">
        <div className="notification-menu-heading"><strong>Likhitha's recent logins</strong><span>Latest 5</span></div>
        {loginLogs.length ? loginLogs.map(item => <article className="login-notification" key={item.id}>
          <strong>{item.browser_name} on {item.os_name}</strong>
          <time dateTime={item.logged_at}>{loginDateTime(item.logged_at)}</time>
        </article>) : <p className="login-notifications-empty">No login notifications yet.</p>}
      </div>}
    </div>}<span className="user-chip">{user.name}</span><button className="icon-btn" onClick={signOut} title="Sign out"><LogOut size={17} /></button></div></header>
    <main className="main-content">
      <div className="hero"><div className="hero-copy"><div className="eyebrow"><Sparkles size={14} /> THE YEAR-END EDITION · A SEASON OF NEW BEGINNINGS</div><h1>{isAdmin ? "The New Year control room." : <>Hello, {user.name}😄<em>.</em></>}</h1><p>{isAdmin ? "Create little moments, one day at a time." : "A little something is waiting for you..."}</p></div><div className="hero-media-wrap"><div className="countdown hero-media"><video key={activeMedia} src={`/media/${activeMedia}`} autoPlay loop muted playsInline onError={() => setActiveMedia(current => current === DEFAULT_MEDIA ? current : DEFAULT_MEDIA)} /></div><svg className="hero-media-text" viewBox="0 0 280 220" aria-hidden="true"><defs><path id="heroCircleTextPath" d="M 140 210 A 130 100 0 1 1 140 10 A 130 100 0 1 1 140 210" /></defs><text><textPath href="#heroCircleTextPath" startOffset="50%" textAnchor="middle">A little magic, a new year, best friends.</textPath></text></svg></div></div>
      {notice && <div className="notice"><CheckCircle2 size={17} />{notice}<button onClick={() => setNotice("")}>×</button></div>}
      {error && <div className="error-banner">{error}<button onClick={() => setError("")}>×</button></div>}
      {dataLoading && <div className="notice"><Clock3 size={16} />Loading your New Year surprises…</div>}
      {isAdmin ? <section className="admin-layout">
        <div className="panel editor">
          <div className="panel-heading"><div><span className="eyebrow">YOUR WORKSHOP</span><h2>{editing ? "Edit a task" : "Create a daily task"}</h2></div><div className="round-icon"><WandSparkles size={19} /></div></div>
          <form className="stack" onSubmit={saveTask}>
            <label>Task title<input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. A little trip down memory lane" required /></label>
            <label>Question or prompt<textarea rows="4" value={draft.prompt} onChange={e => setDraft({ ...draft, prompt: e.target.value })} placeholder="What is one childhood memory that still makes you smile?" required /></label>
            <div className="two-col"><label>Unlock date<input type="date" min={today} max={NEW_YEAR} value={draft.task_date} onChange={e => setDraft({ ...draft, task_date: e.target.value })} required /></label><label>Answer type<select value={draft.task_type} onChange={e => setDraft({ ...draft, task_type: e.target.value })}><option value="text">Written answer</option><option value="mcq">Multiple choice</option></select></label></div>
            {draft.task_type === "mcq" && <div className="options-editor"><label>Answer choices</label>{draft.options.map((option, index) => <input key={index} value={option} onChange={e => setDraft({ ...draft, options: draft.options.map((item, i) => i === index ? e.target.value : item) })} placeholder={`Option ${String.fromCharCode(65 + index)}`} />)}</div>}
            <div className="form-actions"><button className="primary" type="submit"><Plus size={16} />{editing ? "Save changes" : "Schedule this task"}</button>{editing && <button type="button" className="secondary" onClick={resetDraft}>Cancel</button>}</div>
          </form>
          <div className="stack"><label htmlFor="hero-media-preset">Hero video preset<select id="hero-media-preset" value={activeMedia} onChange={event => setActiveMedia(event.target.value)}>{MEDIA_PRESETS.map(preset => <option key={preset.file} value={preset.file} disabled={preset.disabled}>{preset.label}</option>)}</select></label></div>
        </div>
        <div className="panel"><div className="panel-heading"><div><span className="eyebrow">THE NEW YEAR JOURNEY</span><h2>Scheduled tasks</h2></div><span className="count-pill">{tasks.length} total</span></div>
          <div className="task-list">{tasks.map(task => <article className="task-row" key={task.id}><div className="date-tile"><b>{new Date(`${task.task_date}T12:00:00`).getDate()}</b><span>{new Date(`${task.task_date}T12:00:00`).toLocaleDateString("en", { month: "short" })}</span></div><div className="task-info"><strong>{task.title}</strong><p>{task.task_type === "mcq" ? "Multiple choice" : "Written response"} · {dateLabel(task.task_date)}</p></div><span className={`status ${task.task_date <= today ? "live" : "queued"}`}>{task.task_date <= today ? "Unlocked" : "Scheduled"}</span><button className="tiny-btn" onClick={() => editTask(task)} title="Edit task"><Pencil size={14} /></button><button className="tiny-btn danger" onClick={() => deleteTask(task.id)} title="Delete task"><Trash2 size={15} /></button></article>)}{!tasks.length && <div className="empty">Your first little surprise is waiting to be created.</div>}</div>
          <button className="reset-link" onClick={clearDemoData}><RotateCcw size={13} /> Reset all challenge data</button>
        </div>
        <div className="panel admin-stats"><div className="stat"><Users size={18} /><span>LIKHITHA</span><strong>{PARTICIPANT_NAME}</strong></div><div className="stat"><Gift size={18} /><span>TASKS CREATED</span><strong>{tasks.length}</strong></div><div className="stat"><MessageCircleHeart size={18} /><span>ANSWERS RECEIVED</span><strong>{answers.length}</strong></div></div>
        <div className="panel responses"><div className="panel-heading"><div><span className="eyebrow">FROM {PARTICIPANT_NAME.toUpperCase()}</span><h2>Likhitha's responses</h2></div><span className="count-pill">{answers.length} received</span></div>
          {answers.length ? [...answers].sort((a, b) => b.submitted_at.localeCompare(a.submitted_at)).map(item => <article className="response" key={item.id}><div className="response-head"><strong>{item.title}</strong><span>{dateLabel(item.task_date)}</span><button className="tiny-btn danger response-delete" type="button" title="Delete answer" aria-label={`Delete answer for ${item.title}`} onClick={() => deleteAnswer(item.id)}><Trash2 size={14} /></button></div><p>{item.answer}</p></article>) : <div className="empty">Likhitha's answers will appear here after she completes a task. Keep the surprises coming. ✨</div>}
        </div>
        <div className="panel responses"><div className="panel-heading"><div><span className="eyebrow">A NOTE FROM {PARTICIPANT_NAME.toUpperCase()}</span><h2>Questions for you</h2></div><button className="queue-toggle" type="button" aria-expanded={questionsExpanded} aria-controls="question-queue" onClick={() => setQuestionsExpanded(value => !value)}><span>{questions.length} received</span><ChevronDown className={questionsExpanded ? "expanded" : ""} size={16} /></button></div>
          {questionsExpanded && <div className="question-queue" id="question-queue">{questions.length ? [...questions].sort((a, b) => b.submitted_at.localeCompare(a.submitted_at)).map(item => <article className="question-entry" key={item.id}><div className="response-head"><strong>{item.participant}</strong><span>{new Date(item.submitted_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span><button className="tiny-btn danger response-delete" type="button" title="Delete question" aria-label="Delete question" onClick={() => deleteQuestion(item.id)}><Trash2 size={14} /></button></div><p>{item.question}</p><form className="reply-form" onSubmit={event => saveQuestionReply(event, item.id)}><label htmlFor={`reply-${item.id}`}>Your reply<textarea id={`reply-${item.id}`} rows="2" value={replyDrafts[item.id] ?? item.reply ?? ""} onChange={event => setReplyDrafts(prev => ({ ...prev, [item.id]: event.target.value }))} placeholder="Write a reply to Likhitha…" required /></label><button className="secondary" type="submit" disabled={!(replyDrafts[item.id] ?? item.reply ?? "").trim()}><Send size={14} />{item.reply ? "Update reply" : "Send reply"}</button></form></article>) : <div className="empty">Questions Likhitha sends you will appear here.</div>}</div>}
        </div>
      </section> : <section className="participant-layout">
        <div className="progress-card"><div className="progress-top"><span>YOUR NEW YEAR JOURNEY</span><strong>{progress}%</strong></div><div className="progress-track"><i style={{ width: `${progress}%` }} /></div><div className="progress-bottom"><span><Sparkles size={12} />{myAnswers.length} of {tasks.length} little moments uncovered</span><span>{tasks.length ? "Every answer adds a little sparkle." : "Your story starts with the first surprise."}</span></div></div>
        {today >= NEW_YEAR && showNewYearNote && <section className="new-year-note" aria-labelledby="new-year-note-title"><button className="new-year-note-close" type="button" aria-label="Dismiss New Year message" onClick={() => setShowNewYearNote(false)}>×</button><PartyPopper size={32} /><span className="eyebrow">A BRAND NEW CHAPTER</span><h2 id="new-year-note-title">Happy New Year, {PARTICIPANT_NAME}!</h2><p>Every little question was a way to know you a little better. Here's to more moments, more surprises, and a wonderful year ahead.</p><span className="reveal-signoff">Your Secret Santa</span></section>}
        {todaysTask ? <div className="daily-card"><div className="daily-top"><span className="eyebrow"><Sparkles size={14} /> YOUR LITTLE MOMENT FOR TODAY</span><span className="date-chip"><CalendarDays size={13} />{dateLabel(today)}</span></div><div className="daily-content"><div className="daily-ornament">✦</div><h2>{todaysTask.title}</h2><p className="question">{todaysTask.prompt}</p><form onSubmit={submitAnswer} className="answer-form">{todaysTask.task_type === "mcq" ? <div className="choice-list">{todaysTask.options.map((option, index) => <label className={`choice ${selected === option ? "chosen" : ""}`} key={`${option}-${index}`}><input type="radio" name="choice" value={option} checked={selected === option} onChange={() => setSelected(option)} /><span className="choice-letter">{String.fromCharCode(65 + index)}</span><span>{option}</span></label>)}</div> : <textarea rows="5" value={answer} onChange={e => setAnswer(e.target.value)} placeholder="No rush. We'd love to hear your answer…" />}<button className="primary submit" type="submit" disabled={!(todaysTask.task_type === "mcq" ? selected : answer.trim())}>Send my answer <Send size={15} /></button></form><p className="privacy-note"><LockKeyhole size={12} /> Your answer is stored securely with your account.</p></div></div> : <div className="waiting-card"><div className="gift-glow"><Gift size={34} /></div><h2>{completedIds.size >= availableTasks.length && availableTasks.length ? "Today's little moment is complete." : "The next little secret is on its way."}</h2><p>{completedIds.size >= availableTasks.length && availableTasks.length ? "You've collected every available moment. Keep an eye out for the next one." : "You've answered the secret question! Stay tuned for another one to uncover."}</p>{nextTask && <span className="next-date"><Clock3 size={14} /> Next surprise · {dateLabel(nextTask.task_date)}</span>}</div>}
        <div className="history"><div className="section-heading"><div><span className="eyebrow">LITTLE MOMENTS, KEPT</span><h2>Your journey so far</h2></div><Heart size={20} /></div>
          {todayAnswers.length ? todayAnswers.map(item => <article className="history-item" key={item.id}><div className="history-check"><CheckCircle2 size={17} /></div><div><strong>{item.title}</strong><p>{item.answer}</p><span>{dateLabel(item.task_date)}</span></div></article>) : <p className="muted">No entries for today yet.</p>}
          {previousAnswers.length > 0 && <>
            <button className="queue-toggle" type="button" aria-expanded={showPreviousMoments} aria-controls="previous-moments" onClick={() => setShowPreviousMoments(value => !value)}>{showPreviousMoments ? "Hide previous moments" : `Show previous moments (${previousAnswers.length})`}<ChevronDown className={showPreviousMoments ? "expanded" : ""} size={16} /></button>
            <div id="previous-moments" aria-hidden={!showPreviousMoments} style={{ display: "grid", gridTemplateRows: showPreviousMoments ? "1fr" : "0fr", opacity: showPreviousMoments ? 1 : 0, transition: "grid-template-rows 250ms ease, opacity 250ms ease" }}>
              <div style={{ minHeight: 0, overflow: "hidden" }}>{previousAnswers.map(item => <article className="history-item" key={item.id}><div className="history-check"><CheckCircle2 size={17} /></div><div><strong>{item.title}</strong><p>{item.answer}</p><span>{dateLabel(item.task_date)}</span></div></article>)}</div>
            </div>
          </>}
        </div>
        <div className="panel ask-panel"><div className="panel-heading"><div><span className="eyebrow">YOUR TURN TO ASK</span><h2>Curious about me?</h2></div><div className="round-icon"><MessageCircleHeart size={19} /></div></div><p className="muted">Is there something you'd like to know about me? Send your question to Secret Santa.</p><form className="stack" onSubmit={submitQuestion}><label>Your question<textarea rows="3" value={question} onChange={event => setQuestion(event.target.value)} placeholder="Ask me anything…" required /></label><button className="primary" type="submit" disabled={!question.trim()}><Send size={15} /> Send a question</button></form></div>
        <div className="panel responses"><div className="panel-heading"><div><span className="eyebrow">YOUR QUESTIONS</span><h2>Questions & replies</h2></div><span className="count-pill">{myQuestions.length} sent</span></div>
          {todayQuestionThreads.length ? renderQuestionThreads(todayQuestionThreads) : <div className="empty">No entries for today yet.</div>}
          {previousQuestions.length > 0 && <>
            <button className="queue-toggle" type="button" aria-expanded={showPreviousQuestions} aria-controls="previous-questions" onClick={() => setShowPreviousQuestions(value => !value)}>{showPreviousQuestions ? "Hide previous questions" : `Show previous questions (${previousQuestions.length})`}<ChevronDown className={showPreviousQuestions ? "expanded" : ""} size={16} /></button>
            <div id="previous-questions" aria-hidden={!showPreviousQuestions} style={{ display: "grid", gridTemplateRows: showPreviousQuestions ? "1fr" : "0fr", opacity: showPreviousQuestions ? 1 : 0, transition: "grid-template-rows 250ms ease, opacity 250ms ease" }}>
              <div style={{ minHeight: 0, overflow: "hidden" }}>{renderQuestionThreads(previousQuestionThreads)}</div>
            </div>
          </>}
        </div>
      </section>}
      <footer className="app-footer"><span>✦ MADE FOR A LITTLE NEW YEAR MAGIC ✦</span></footer>
    </main>
  </div>{syncLoaderVisible && <SyncLoadingOverlay fading={syncLoaderFading} onVideoError={() => dismissSyncLoader(true)} />}</>;
}
export default App;
