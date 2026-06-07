import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AlarmClock,
  Bell,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  Edit3,
  Filter,
  ListTodo,
  Plus,
  Search,
  Trash2,
  Undo2,
  X
} from "lucide-react";

const STORAGE_KEY = "todo-reminder.tasks";
const SETTINGS_KEY = "todo-reminder.settings";

const categories = ["工作", "学习", "生活", "健康", "其他"];
const priorities = [
  { value: "high", label: "高", minutes: 15 },
  { value: "medium", label: "中", minutes: 30 },
  { value: "low", label: "低", minutes: 60 }
];

const toLocalInputValue = (date) => {
  date.setSeconds(0, 0);
  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return offsetDate.toISOString().slice(0, 16);
};

const nowInputValue = () => {
  const date = new Date(Date.now() + 30 * 60 * 1000);
  return toLocalInputValue(date);
};

const readJson = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

const formatTime = (value) => {
  if (!value) return "未设置";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
};

const relativeDue = (value) => {
  if (!value) return "无提醒时间";
  const diff = new Date(value).getTime() - Date.now();
  const minutes = Math.round(Math.abs(diff) / 60000);
  if (diff < 0) {
    if (minutes < 60) return `已超时 ${minutes} 分钟`;
    return `已超时 ${Math.round(minutes / 60)} 小时`;
  }
  if (minutes < 1) return "即将到期";
  if (minutes < 60) return `${minutes} 分钟后`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} 小时后`;
  return `${Math.round(minutes / 1440)} 天后`;
};

const getStatus = (task) => {
  if (task.done) return "done";
  if (task.dueAt && new Date(task.dueAt).getTime() <= Date.now()) return "overdue";
  return "active";
};

function App() {
  const [tasks, setTasks] = useState(() => readJson(STORAGE_KEY, []));
  const [settings, setSettings] = useState(() =>
    readJson(SETTINGS_KEY, { sound: true, desktop: false })
  );
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    title: "",
    dueAt: nowInputValue(),
    category: "工作",
    priority: "medium",
    note: ""
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    const timer = setInterval(() => {
      const dueTasks = tasks.filter((task) => {
        if (task.done || task.notifiedAt || !task.dueAt) return false;
        return new Date(task.dueAt).getTime() <= Date.now();
      });

      if (!dueTasks.length) return;

      setTasks((current) =>
        current.map((task) =>
          dueTasks.some((item) => item.id === task.id)
            ? { ...task, notifiedAt: new Date().toISOString() }
            : task
        )
      );

      const message =
        dueTasks.length === 1
          ? `${dueTasks[0].title} 已到提醒时间`
          : `${dueTasks.length} 个待办已到提醒时间`;
      setNotice(message);

      if (settings.desktop && "Notification" in window && Notification.permission === "granted") {
        dueTasks.forEach((task) => {
          new Notification("待办提醒", {
            body: `${task.title} · ${formatTime(task.dueAt)}`
          });
        });
      }
    }, 15000);

    return () => clearInterval(timer);
  }, [settings.desktop, tasks]);

  const stats = useMemo(() => {
    const active = tasks.filter((task) => getStatus(task) === "active").length;
    const overdue = tasks.filter((task) => getStatus(task) === "overdue").length;
    const done = tasks.filter((task) => task.done).length;
    return { active, overdue, done, total: tasks.length };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        const status = getStatus(task);
        const matchesFilter = filter === "all" || status === filter;
        const text = `${task.title} ${task.note} ${task.category}`.toLowerCase();
        return matchesFilter && text.includes(query.trim().toLowerCase());
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return new Date(a.dueAt || "2999-12-31").getTime() - new Date(b.dueAt || "2999-12-31").getTime();
      });
  }, [filter, query, tasks]);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      title: "",
      dueAt: nowInputValue(),
      category: "工作",
      priority: "medium",
      note: ""
    });
  };

  const saveTask = (event) => {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setNotice("先写下待办事项名称");
      return;
    }

    if (editingId) {
      setTasks((current) =>
        current.map((task) =>
          task.id === editingId
            ? {
                ...task,
                ...form,
                title,
                notifiedAt:
                  task.dueAt === form.dueAt && task.title === title ? task.notifiedAt : null
              }
            : task
        )
      );
      setNotice("待办已更新");
    } else {
      setTasks((current) => [
        {
          ...form,
          id: crypto.randomUUID(),
          title,
          done: false,
          createdAt: new Date().toISOString(),
          notifiedAt: null
        },
        ...current
      ]);
      setNotice("待办已加入提醒列表");
    }

    resetForm();
  };

  const editTask = (task) => {
    setEditingId(task.id);
    setForm({
      title: task.title,
      dueAt: task.dueAt,
      category: task.category,
      priority: task.priority,
      note: task.note
    });
  };

  const toggleDone = (id) => {
    setTasks((current) =>
      current.map((task) =>
        task.id === id ? { ...task, done: !task.done, notifiedAt: task.done ? null : task.notifiedAt } : task
      )
    );
  };

  const snoozeTask = (id) => {
    setTasks((current) =>
      current.map((task) =>
        task.id === id
          ? {
              ...task,
              dueAt: toLocalInputValue(new Date(Date.now() + 10 * 60 * 1000)),
              done: false,
              notifiedAt: null
            }
          : task
      )
    );
    setNotice("已延后 10 分钟");
  };

  const deleteTask = (id) => {
    setTasks((current) => current.filter((task) => task.id !== id));
    if (editingId === id) resetForm();
  };

  const requestNotifications = async () => {
    if (!("Notification" in window)) {
      setNotice("当前浏览器不支持桌面通知");
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      setSettings((current) => ({ ...current, desktop: true }));
      setNotice("桌面通知已开启");
    } else {
      setSettings((current) => ({ ...current, desktop: false }));
      setNotice("未获得桌面通知权限");
    }
  };

  return (
    React.createElement("main", { className: "app-shell" },
      React.createElement("section", { className: "hero-band" },
        React.createElement("div", { className: "hero-copy" },
          React.createElement("div", { className: "brand-row" },
            React.createElement("span", { className: "brand-mark" }, React.createElement(ListTodo, { size: 24 })),
            React.createElement("span", null, "待办事项提醒工具")
          ),
          React.createElement("h1", null, "今天要做的事，一眼就清楚"),
          React.createElement("p", null, "记录任务、设置时间、到点提醒，并把完成事项沉淀在本地浏览器中。")
        ),
        React.createElement("div", { className: "clock-panel" },
          React.createElement(AlarmClock, { size: 34 }),
          React.createElement("span", null, new Intl.DateTimeFormat("zh-CN", {
            weekday: "long",
            hour: "2-digit",
            minute: "2-digit"
          }).format(new Date())),
          React.createElement("small", null, `${stats.active} 个进行中 · ${stats.overdue} 个已超时`)
        )
      ),

      notice &&
        React.createElement("div", { className: "toast", role: "status" },
          React.createElement(BellRing, { size: 18 }),
          React.createElement("span", null, notice),
          React.createElement("button", { "aria-label": "关闭提示", onClick: () => setNotice("") },
            React.createElement(X, { size: 16 })
          )
        ),

      React.createElement("section", { className: "workbench" },
        React.createElement("form", { className: "task-form", onSubmit: saveTask },
          React.createElement("div", { className: "form-title" },
            React.createElement("h2", null, editingId ? "编辑提醒" : "新建提醒"),
            editingId &&
              React.createElement("button", { type: "button", className: "ghost-button", onClick: resetForm },
                React.createElement(Undo2, { size: 16 }),
                React.createElement("span", null, "取消")
              )
          ),
          React.createElement("label", null,
            React.createElement("span", null, "事项"),
            React.createElement("input", {
              value: form.title,
              onChange: (event) => setForm({ ...form, title: event.target.value }),
              placeholder: "例如：提交周报",
              maxLength: 60
            })
          ),
          React.createElement("label", null,
            React.createElement("span", null, "提醒时间"),
            React.createElement("input", {
              type: "datetime-local",
              value: form.dueAt,
              onChange: (event) => setForm({ ...form, dueAt: event.target.value })
            })
          ),
          React.createElement("div", { className: "field-grid" },
            React.createElement("label", null,
              React.createElement("span", null, "分类"),
              React.createElement("select", {
                value: form.category,
                onChange: (event) => setForm({ ...form, category: event.target.value })
              }, categories.map((category) =>
                React.createElement("option", { key: category, value: category }, category)
              ))
            ),
            React.createElement("label", null,
              React.createElement("span", null, "优先级"),
              React.createElement("select", {
                value: form.priority,
                onChange: (event) => setForm({ ...form, priority: event.target.value })
              }, priorities.map((priority) =>
                React.createElement("option", { key: priority.value, value: priority.value }, priority.label)
              ))
            )
          ),
          React.createElement("label", null,
            React.createElement("span", null, "备注"),
            React.createElement("textarea", {
              value: form.note,
              onChange: (event) => setForm({ ...form, note: event.target.value }),
              placeholder: "补充地点、材料或上下文",
              rows: 4
            })
          ),
          React.createElement("button", { className: "primary-button", type: "submit" },
            editingId ? React.createElement(Check, { size: 18 }) : React.createElement(Plus, { size: 18 }),
            React.createElement("span", null, editingId ? "保存修改" : "添加提醒")
          ),
          React.createElement("div", { className: "notification-row" },
            React.createElement("button", { type: "button", className: "ghost-button", onClick: requestNotifications },
              React.createElement(Bell, { size: 16 }),
              React.createElement("span", null, settings.desktop ? "桌面通知已开" : "开启桌面通知")
            )
          )
        ),

        React.createElement("section", { className: "task-area" },
          React.createElement("div", { className: "stats-row" },
            React.createElement("div", null, React.createElement("strong", null, stats.total), React.createElement("span", null, "全部")),
            React.createElement("div", null, React.createElement("strong", null, stats.active), React.createElement("span", null, "进行中")),
            React.createElement("div", null, React.createElement("strong", null, stats.overdue), React.createElement("span", null, "超时")),
            React.createElement("div", null, React.createElement("strong", null, stats.done), React.createElement("span", null, "完成"))
          ),

          React.createElement("div", { className: "toolbar" },
            React.createElement("div", { className: "search-box" },
              React.createElement(Search, { size: 18 }),
              React.createElement("input", {
                value: query,
                onChange: (event) => setQuery(event.target.value),
                placeholder: "搜索事项、备注或分类"
              })
            ),
            React.createElement("div", { className: "filter-tabs", "aria-label": "筛选待办" },
              [
                ["all", "全部"],
                ["active", "进行中"],
                ["overdue", "已超时"],
                ["done", "已完成"]
              ].map(([value, label]) =>
                React.createElement("button", {
                  key: value,
                  className: filter === value ? "active" : "",
                  onClick: () => setFilter(value),
                  type: "button"
                },
                  React.createElement(Filter, { size: 14 }),
                  React.createElement("span", null, label)
                )
              )
            )
          ),

          React.createElement("div", { className: "task-list" },
            filteredTasks.length === 0
              ? React.createElement("div", { className: "empty-state" },
                  React.createElement(CalendarClock, { size: 40 }),
                  React.createElement("h3", null, "暂时没有匹配的待办"),
                  React.createElement("p", null, "换个筛选条件，或添加一个新的提醒。")
                )
              : filteredTasks.map((task) =>
                  React.createElement(TaskItem, {
                    key: task.id,
                    task,
                    onToggle: toggleDone,
                    onEdit: editTask,
                    onSnooze: snoozeTask,
                    onDelete: deleteTask
                  })
                )
          )
        )
      )
    )
  );
}

function TaskItem({ task, onToggle, onEdit, onSnooze, onDelete }) {
  const status = getStatus(task);
  const priority = priorities.find((item) => item.value === task.priority);

  return React.createElement("article", { className: `task-item ${status} priority-${task.priority}` },
    React.createElement("button", {
      className: "check-button",
      type: "button",
      onClick: () => onToggle(task.id),
      "aria-label": task.done ? "标记为未完成" : "标记为完成"
    }, task.done ? React.createElement(CheckCircle2, { size: 22 }) : React.createElement(Circle, { size: 22 })),
    React.createElement("div", { className: "task-content" },
      React.createElement("div", { className: "task-head" },
        React.createElement("h3", null, task.title),
        React.createElement("span", { className: "priority-pill" }, `${priority?.label || "中"}优先级`)
      ),
      task.note && React.createElement("p", null, task.note),
      React.createElement("div", { className: "meta-row" },
        React.createElement("span", null, React.createElement(CalendarClock, { size: 15 }), formatTime(task.dueAt)),
        React.createElement("span", null, React.createElement(Clock3, { size: 15 }), relativeDue(task.dueAt)),
        React.createElement("span", null, task.category)
      )
    ),
    React.createElement("div", { className: "action-row" },
      React.createElement("button", { type: "button", onClick: () => onEdit(task), "aria-label": "编辑" },
        React.createElement(Edit3, { size: 17 })
      ),
      React.createElement("button", { type: "button", onClick: () => onSnooze(task.id), "aria-label": "延后 10 分钟" },
        React.createElement(AlarmClock, { size: 17 })
      ),
      React.createElement("button", { type: "button", onClick: () => onDelete(task.id), "aria-label": "删除" },
        React.createElement(Trash2, { size: 17 })
      )
    )
  );
}

createRoot(document.getElementById("root")).render(React.createElement(App));
