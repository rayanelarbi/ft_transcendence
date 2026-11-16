// import React from 'react'

import { useState } from 'react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

type Task = {
    id: string
    title: string
    // desc: string
    completed: boolean
}

type PlannerList = {
    id: string
    title: string
    tasks: Task[]
}

function Planner() {
    const { t } = useTranslation()

    const [lists, setLists] = useState<PlannerList[]>([])
    const [activeListId, setActiveListId] = useState<string | null>(null)
    const [newTask, setNewTask] = useState('')
    const [isEditingTitle, setIsEditingTitle] = useState(false)
    const [showLists, setShowLists] = useState(false)

    const activeList = lists.find(list => list.id === activeListId)

    const createList = () => {
        const newList: PlannerList = {
            // id: crypto.randomUUID(),
            id: useId(),
            title: t('New Tasks list'),
            tasks: []
        }

        setLists(current => [...current, newList])
        setActiveListId(newList.id)
        setShowLists(false)
    }

    const updateList = (updatedList: PlannerList) => {
        setLists(current =>
            current.map(list =>
                list.id === updatedList.id ? updatedList : list
            )
        )
    }

    const addTask = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault()

        if (!activeList || !newTask.trim())
            return

        const task: Task = {
            id: crypto.randomUUID(),
            title: newTask.trim(),
            completed: false
        }

        updateList({
            ...activeList,
            tasks: [...activeList.tasks, task]
        })

        setNewTask('')
    }

    const toggleTask = (taskId: string) => {
        if (!activeList)
            return

        updateList({
            ...activeList,
            tasks: activeList.tasks.map(task =>
                task.id === taskId
                    ? { ...task, completed: !task.completed }
                    : task
            )
        })
    }

    const deleteTask = (taskId: string) => {
        if (!activeList)
            return

        updateList({
            ...activeList,
            tasks: activeList.tasks.filter(task => task.id !== taskId)
        })
    }

    const updateTitle = (title: string) => {
        if (!activeList || !title.trim())
            return

        updateList({
            ...activeList,
            title: title.trim()
        })

        setIsEditingTitle(false)
    }

    const shareList = async () => {
        if (!activeList)
            return

        const content = [
            activeList.title,
            '',
            ...activeList.tasks.map(task =>
                `${task.completed ? '[x]' : '[ ]'} ${task.title}`
            )
        ].join('\n')

        try {
            if (navigator.share) {
                await navigator.share({
                    title: activeList.title,
                    text: content
                })
            } else {
                await navigator.clipboard.writeText(content)
            }
        } catch (error) {
            if (error instanceof Error && error.name !== 'AbortError')
                console.error('Share error:', error)
        }
    }

    const completedTasks =
        activeList?.tasks.filter(task => task.completed).length ?? 0

    const totalTasks = activeList?.tasks.length ?? 0

    const progress =
        totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0

    return (
        <div className="min-h-dvh bg-base-100 text-base-content">

            {/* Header */}
            <header className="navbar bg-base-200 px-4 sm:px-8 shadow-sm">
                <div className="flex-1">
                    <h1 className="text-2xl font-bold">
                        {t('planner.title')}
                    </h1>
                </div>

                <div className="flex gap-2">
                    <button
                        className="btn btn-primary"
                        onClick={createList}
                    >
                        + New
                    </button>

                    <button
                        className="btn btn-outline"
                        onClick={() => setShowLists(current => !current)}
                        disabled={lists.length === 0}
                    >
                        Open
                    </button>

                    <button
                        className="btn btn-neutral"
                        onClick={shareList}
                        disabled={!activeList}
                    >
                        Share
                    </button>
                </div>
            </header>

            {/* Main content */}
            <main className="mx-auto max-w-5xl p-4 sm:p-8">

                {/* List selector */}
                {showLists && (
                    <div className="card bg-base-200 shadow-sm mb-6">
                        <div className="card-body">
                            <h2 className="card-title">
                                {t('planner.myLists')}
                            </h2>

                            {lists.map(list => (
                                <button
                                    key={list.id}
                                    onClick={() => {
                                        setActiveListId(list.id)
                                        setShowLists(false)
                                    }}
                                    className={`btn justify-start ${
                                        activeListId === list.id
                                            ? 'btn-primary'
                                            : 'btn-ghost'
                                    }`}
                                >
                                    {list.title}
                                    <span className="badge">
                                        {list.tasks.length}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {!activeList ? (
                    <div className="hero min-h-[60vh]">
                        <div className="hero-content text-center">
                            <div className="max-w-md">
                                <div className="text-6xl mb-6">✦</div>

                                <h2 className="text-3xl font-bold mb-4">
                                    {t('planner.welcome')}
                                </h2>

                                <p className="text-base-content/60 mb-6">
                                    {t('planner.emptyDescription')}
                                </p>

                                <button
                                    className="btn btn-primary"
                                    onClick={createList}
                                >
                                    + {t('planner.createFirst')}
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col gap-6">

                        {/* Planner title */}
                        <section className="flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <div className="flex-1">
                                    {isEditingTitle ? (
                                        <input
                                            autoFocus
                                            className="input input-bordered text-2xl font-bold w-full max-w-md"
                                            defaultValue={activeList.title}
                                            onBlur={event =>
                                                updateTitle(event.target.value)
                                            }
                                            onKeyDown={event => {
                                                if (event.key === 'Enter')
                                                    updateTitle(event.currentTarget.value)
                                                if (event.key === 'Escape')
                                                    setIsEditingTitle(false)
                                            }}
                                        />
                                    ) : (
                                        <h2
                                            className="text-3xl font-bold cursor-pointer"
                                            onClick={() => setIsEditingTitle(true)}
                                            title={t('planner.editTitle')}
                                        >
                                            {activeList.title} ✎
                                        </h2>
                                    )}

                                    <p className="text-base-content/60 mt-2">
                                        {completedTasks} / {totalTasks} {t('planner.completed')}
                                    </p>
                                </div>

                                <div className="badge badge-primary badge-lg">
                                    {Math.round(progress)}%
                                </div>
                            </div>

                            <progress
                                className="progress progress-primary w-full"
                                value={progress}
                                max="100"
                            />
                        </section>

                        {/* Add task */}
                        <section className="card bg-base-200 shadow-sm">
                            <div className="card-body">
                                <h3 className="card-title">
                                    {t('planner.addTask')}
                                </h3>

                                <form
                                    onSubmit={addTask}
                                    className="flex flex-col sm:flex-row gap-3"
                                >
                                    <input
                                        type="text"
                                        className="input input-bordered flex-1"
                                        placeholder={t('planner.taskPlaceholder')}
                                        value={newTask}
                                        onChange={event =>
                                            setNewTask(event.target.value)
                                        }
                                    />

                                    <button
                                        type="submit"
                                        className="btn btn-primary"
                                        disabled={!newTask.trim()}
                                    >
                                        + {t('planner.add')}
                                    </button>
                                </form>
                            </div>
                        </section>

                        {/* Task list */}
                        <section className="card bg-base-200 shadow-sm">
                            <div className="card-body">
                                <h3 className="card-title mb-2">
                                    {t('planner.tasks')}
                                </h3>

                                {activeList.tasks.length === 0 ? (
                                    <p className="text-center py-10 text-base-content/50">
                                        {t('planner.noTasks')}
                                    </p>
                                ) : (
                                    <div className="flex flex-col divide-y divide-base-300">
                                        {activeList.tasks.map(task => (
                                            <div
                                                key={task.id}
                                                className="flex items-center gap-3 py-4"
                                            >
                                                <input
                                                    type="checkbox"
                                                    className="checkbox checkbox-primary"
                                                    checked={task.completed}
                                                    onChange={() => toggleTask(task.id)}
                                                />

                                                <span className={`flex-1 ${
                                                    task.completed
                                                        ? 'line-through opacity-50'
                                                        : ''
                                                }`}>
                                                    {task.title}
                                                </span>

                                                <button
                                                    className="btn btn-ghost btn-sm text-error"
                                                    onClick={() => deleteTask(task.id)}
                                                    aria-label={t('planner.deleteTask')}
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </section>
                    </div>
                )}
            </main>
        </div>
    )
}

export default Planner

