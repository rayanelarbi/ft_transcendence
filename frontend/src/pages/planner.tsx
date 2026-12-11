import { useState } from "react"
import { useRef, useEffect } from "react";
import Conf from '../config'
import { authenticatedFetch } from "../utils/authenticatedFetch";
import { saveTaskMoves } from "../services/plannerMoves"; // collab:
import { usePlannerRoom } from "../hooks/usePlannerRoom"; // collab:
import ListViewers from "../components/planner/ListViewers"; // collab:
import WeeklyView from "../components/planner/WeeklyView"; // collab:
import { Search, ArrowDownAZ, ArrowUpZA, ListChecks, Kanban, CalendarDays, X, FilterX, EllipsisVertical, Pencil, Trash2, Plus } from "lucide-react";
import ListPermissions from "../components/ListPermissions";
import TaskDetails from "../components/TaskDetails";
import ImportExportModal from "../components/ImportExportModal";
import { useTranslation } from "react-i18next";
import PrivacyPolicy from "../components/PrivacyPolicy";
import TermsOfUse from "../components/TermsOfUse";

type AuthorizedUser = {
    id: number;
    username: string;
};

type Task = {
    id: number;
    plannerId: number;
    title: string;
    desc: string;
    status: boolean;
    position: number;
    column: "todo" | "progress" | "done" | "none";

    ownerId: number | null;
    owner: string | null;
    createdAt: string;
    dueDate?: string | null; // collab: the day of the task on a Weekly list
};

type listResponse ={
  id: number,
  title: string,
  ownerId: number,
  owner: string, 
  private: boolean,
  tasks: number[],
  fullTasks: Task[],
  type: string, 
  createdAt: string,
  updatedAt: string,
  allowedToRead: number[],
  allowedToModify: number[], 
  authorizedToRead: AuthorizedUser[],
  authorizedToModify: AuthorizedUser[],
}

const guardPage: listResponse={
    id: -1,
    title: "",
    tasks: [],
    fullTasks: [],
    owner: "",
    ownerId: -1,
    private: true,
    type: "NULL", 
    createdAt: "",
    updatedAt: "",
    allowedToRead: [],
    allowedToModify: [], 
    authorizedToRead: [],
    authorizedToModify: []
}

// collab: the server names a task's description `description`; the page reads `desc`
type ServerTask = Task & { description?: string | null };
type ServerList = Omit<listResponse, "fullTasks"> & { fullTasks?: ServerTask[] };

// Fetches the user's lists; the component stores them (no state set here, so effects may call it)
async function fetchPlannerSession(): Promise<{userId: number, lists: listResponse[]} | undefined>
{
    try{
        const response = await authenticatedFetch(`${Conf.BACKEND_URL}/planner/getList`,
        {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({})
        });

        if (!response.ok) 
            {throw new Error("Error getting user plannerInfos");}

        const ret = await response.json();
        const userId = ret.id;
        let session = ret.list;

        if (!Array.isArray(session)) {
            session = [];
        }

        const normalizedSession: listResponse[] = session.map((list: ServerList) => ({
            ...list,
            allowedToRead: Array.isArray(list.allowedToRead)
                ? list.allowedToRead
                : [],
            allowedToModify: Array.isArray(list.allowedToModify)
                ? list.allowedToModify
                : [],
            authorizedToRead: Array.isArray(list.authorizedToRead)
                ? list.authorizedToRead
                : [],
            authorizedToModify: Array.isArray(list.authorizedToModify)
                ? list.authorizedToModify
                : [],
            // collab: the server names the description `description`, the page reads `desc`
            fullTasks: Array.isArray(list.fullTasks)
                ? list.fullTasks.map((task: ServerTask) => ({...task, desc: task.desc ?? task.description ?? ""}))
                : [],
            tasks: Array.isArray(list.tasks)
                ? list.tasks
                : []
        }));

        return {userId, lists: normalizedSession};
    }
    catch (error) {
        console.error("Planner: could not load the lists", error);
    }
}

function Planner() {
    const { t } = useTranslation();
    const [showNewList, setShowNewList] = useState(false)
    const [showTaskInput, setShowTaskInput] = useState(false);
    const [taskName, setTaskName] = useState("");
    const [activeList, setActiveList] = useState<listResponse>(guardPage)
    const [listName, setName]= useState("");
    const [userList, setList] = useState<listResponse[]>([]);
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
    const [newTitle, setNewTitle] = useState(activeList.title);
    const [newTitleTask, setNewTitleTask] = useState("");
    const [showListMenu, setShowListMenu] = useState(false);
    const [showTypeOfList, setShowTypeOfList] = useState(false);
    const [typeOfListVar, setTypeOfListVar] = useState("");
    const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
    const [hoveredTaskId, setHoveredTaskId] = useState<number | null>(null);
    const [hoveredColumn, setHoveredColumn] = useState<string | null>(null);
    const [showListResearch, setshowListResearch] = useState(false);
    const [searchListInput, setSearchListInput] = useState("");
    const [sortType, setSortType] = useState("NULL");
    const [filterType, setFilterType] = useState("ALL")
    // collab: bumped to fetch the lists again when another user changes the open one
    const [reloadKey, setReloadKey] = useState(0);
    const { viewers } = usePlannerRoom(activeList.id !== -1 ? activeList.id : null, {
        onChanged: () => setReloadKey(key => key + 1),
        onRemoved: () => {
            setActiveList(guardPage);
            setReloadKey(key => key + 1);
        },
        onInvited: () => {
            setReloadKey(key => key + 1);
        },
    });
    const [showListPermissions, setShowListPermissions] = useState(false);
    const [readUsers, setReadUsers] = useState<AuthorizedUser[]>([]);
    const [modifyUsers, setModifyUsers] = useState<AuthorizedUser[]>([]);
    const [currentUserId, setCurrentUserId] = useState<number>(-1);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [showTaskDetails, setShowTaskDetails] = useState(false);
    const [taskAuthorizedUsers, setTaskAuthorizedUsers] = useState<AuthorizedUser[]>([]);
    const [showImportMenu, setShowImportMenu] = useState(false);
    const [showShareMenu, setShowShareMenu] = useState(false);
    const [plannerAction, setPlannerAction] = useState<"import" | "export" | "send" | "invite" |null>(null);
    const [legalPage, setLegalPage] = useState<"privacy" | "terms" | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [listsPerPage] = useState(5);
    const importMenuRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLInputElement>(null);
    const listMenuRef = useRef<HTMLDivElement>(null);
    const taskInputRef = useRef<HTMLDivElement>(null);
    const listSearchRef = useRef<HTMLDivElement>(null);
    const typeOfListRef = useRef<HTMLDivElement>(null);
    const inputNewListRef = useRef<HTMLDivElement>(null);
    const importShareRef = useRef<HTMLDivElement>(null);

    const toggleListMenu = () => {setShowListMenu(!showListMenu)};

    function handleInputChange(event: React.ChangeEvent<HTMLInputElement>){
        setName(event.target.value)
    }

    const canEdit =
        currentUserId === activeList.ownerId ||
        activeList.allowedToModify.includes(currentUserId);

    function handleDragStart(taskId: number) {
        setDraggedTaskId(taskId);
    }

    async function openTaskDetails(task: Task) {
        const normalizedTask: Task = {
            ...task,
            desc: task.desc ?? (task as ServerTask).description ?? ""
        };

        setSelectedTask(normalizedTask);

        try {
            const users = await getTaskAuthorizedUsers();

            setTaskAuthorizedUsers(users);
            setShowTaskDetails(true);

        } catch (error) {
            console.error("Error loading authorized users:", error);
            alert(t("planner.errors.loadUsers"));
        }
    }

async function closeTaskDetails() {
    // collab: read-only users have nothing to save; the server would refuse it
    if (!selectedTask || !canEdit) {
        setSelectedTask(null);
        setShowTaskDetails(false);
        return;
    }

    try {
        const response = await authenticatedFetch(
            `${Conf.BACKEND_URL}/planner/updateTaskDetails`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    id: selectedTask.id,
                    desc: selectedTask.desc,
                    task: selectedTask
                })
            }
        );

        if (!response.ok) {
            throw new Error("Could not save task changes");
        }
        const answer = await response.json();

        const updatedTask: Task = {
            ...answer,
            desc: answer.description ?? answer.desc ?? ""
        };

        // Update active list
        setActiveList(prev => ({
            ...prev,
            fullTasks: prev.fullTasks.map(task =>
                task.id === updatedTask.id
                    ? updatedTask
                    : task
            )
        }));

        // Updates all list
        setList(prev => prev.map(list =>
            list.id === activeList.id
                ? {
                    ...list,
                    fullTasks: list.fullTasks.map(task =>
                        task.id === updatedTask.id
                            ? updatedTask
                            : task
                    )
                }
                : list
        ));

        setShowTaskDetails(false);
        setSelectedTask(null);

    } catch {
        alert(t("planner.errors.saveTask"));
    }
}

    async function openListPermissions() {
    try {
        if (activeList.id === -1) {
            return;
        }

        const readIds = activeList.allowedToRead ?? [];
        const modifyIds = activeList.allowedToModify ?? [];

        const [read, modify] = await Promise.all([
            getAuthorizedUsers(readIds),
            getAuthorizedUsers(modifyIds)
        ]);

        setReadUsers(read);
        setModifyUsers(modify);

        setShowListPermissions(true);
        setShowListMenu(false);

    } catch {
        alert(t("planner.errors.openPermissions"));
    }
}

    function openMenu() {
        setShowTypeOfList(!showTypeOfList);
        setShowImportMenu(false);
        setShowTaskInput(false);
        setShowNewList(false);
        setShowShareMenu(false)
    }

    function toggleImportMenu() {
        setShowImportMenu(current => !current);
        setShowTypeOfList(false);
        setShowShareMenu(false);
    }

    function toggleShareMenu() {
        setShowShareMenu(current => !current);
        setShowTypeOfList(false);
        setShowImportMenu(false)
    }

    function handlePlannerAction(action: "import" | "export" | "send" | "invite")
    {
        setPlannerAction(action);
        setShowImportMenu(false);
        setShowShareMenu(false);
    }

    function closeList() {
        setActiveList(guardPage);
        setIsEditingTitle(false);
        setShowListMenu(false);
        setShowTaskInput(false);
        setShowTaskDetails(false);
        setSelectedTask(null);
    }

    function inputNewList(typeList: string)
    {
        setTypeOfListVar(typeList)
        setShowTypeOfList(false);
        setShowNewList(true)
    }

    function openList(list: listResponse)
    {
        setNewTitle(list.title)
        setActiveList(list);
    }

    function renameList()
    {
        setShowListMenu(false)
        setIsEditingTitle(true)
    }

    async function getAuthorizedUsers(userIds: number[]): Promise<AuthorizedUser[]>
    {
        if (!Array.isArray(userIds) || userIds.length === 0) {
        return [];
        }

        const uniqueIds = [...new Set(userIds)];
        const users = await Promise.all(
            uniqueIds.map(async (id) => {
            const response = await authenticatedFetch(
                `${Conf.BACKEND_URL}/planner/getUsers`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ id })
                }
            );

            if (!response.ok) {
                throw new Error(`Could not retrieve user ${id}`);
            }

            const user = await response.json();

            return {
                id: user.id,
                username: user.username
            };
        })
    );
        return users;
    }

    async function handlePermissionChange(
        userId: number,
        permission: "allowedToRead" | "allowedToModify",
        checked: boolean
    ) {
        // Save old state for rollBack
        const previousList = activeList;
        const previousReadUsers = readUsers;
        const previousModifyUsers = modifyUsers;

        // Get current permission
        const currentIds = previousList[permission] ?? [];

        // Add or Remove user
        const updatedIds = checked
            ? [...new Set([...currentIds, userId])]
            : currentIds.filter(id => id !== userId);

        // Build new list
        const updatedList: listResponse = {
            ...previousList,
            [permission]: updatedIds
        };

        // Update allowed user
        const updatedReadUsers =
            permission === "allowedToRead"
                ? checked
                    ? [...previousReadUsers, ...previousModifyUsers.filter(u =>
                        u.id === userId && !previousReadUsers.some(r => r.id === userId)
                    )].filter((u, i, arr) =>
                        arr.findIndex(x => x.id === u.id) === i
                    )
                    : previousReadUsers.filter(u => u.id !== userId)
                : previousReadUsers;

        const updatedModifyUsers =
            permission === "allowedToModify"
                ? checked
                    ? [...previousModifyUsers, ...previousReadUsers.filter(u =>
                        u.id === userId && !previousModifyUsers.some(m => m.id === userId)
                    )].filter((u, i, arr) =>
                        arr.findIndex(x => x.id === u.id) === i
                    )
                    : previousModifyUsers.filter(u => u.id !== userId)
                : previousModifyUsers;

        //Update front
        setActiveList(updatedList);

        setList(prev =>
            prev.map(list =>
                list.id === updatedList.id ? updatedList : list
            )
        );

        setReadUsers(updatedReadUsers);
        setModifyUsers(updatedModifyUsers);

        //Update back
        try {
            const response = await authenticatedFetch(
                `${Conf.BACKEND_URL}/planner/updatePermissions`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        listId: activeList.id,
                        userId: userId,
                        permission: permission,
                        checked: checked
                    })
                }
            );

            if (response.status === 403) {
                alert(t("planner.errors.forbidden"));
                return;
            }
            if (response.status === 404) {
                alert(t("planner.errors.listNotFound"));
                return;
            }
            if (response.status === 400) {
                alert(t("planner.errors.invalidPermissions"));
                return;
            }

            if (!response.ok) {
                throw new Error("Could not update permissions");
            }
        } catch {
            alert(t("planner.errors.updatePermission"));
            
            // Rollback frontend
            setActiveList(previousList);
            setList(prev =>
                prev.map(list =>
                    list.id === previousList.id ? previousList : list
                )
            );

            setReadUsers(previousReadUsers);
            setModifyUsers(previousModifyUsers);
        }
    }

    async function getTaskAuthorizedUsers(): Promise<AuthorizedUser[]> {
        const owner: AuthorizedUser = {
            id: activeList.ownerId,
            username: activeList.owner
        };

        // collab: anyone who can open the list can own a task, as the server allows
        const modifyIds = [
            ...(Array.isArray(activeList.allowedToRead) ? activeList.allowedToRead : []),
            ...(Array.isArray(activeList.allowedToModify) ? activeList.allowedToModify : []),
        ];

        const invitedUsers = await getAuthorizedUsers(modifyIds);

        const uniqueUsers = [
            owner,
            ...invitedUsers
        ].filter((user, index, array) =>
            user.id !== -1 &&
            array.findIndex(u => u.id === user.id) === index
        );

        return uniqueUsers;
    }

    async function updateListTitle(newTitle: string)
    {
        try {
            const response= await authenticatedFetch(`${Conf.BACKEND_URL}/planner/updateListTitle`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({id: activeList.id, newTitle: newTitle})
            });

            if(!response.ok)
                throw new Error("Could not update list title")
            const updatedTitle = await response.json()

            setList(prev => prev.map(list =>
                list.id === updatedTitle.id ? { ...list, title: updatedTitle.title } : list
            ));
            setActiveList(prev =>
                prev.id === updatedTitle.id ? { ...prev, title: updatedTitle.title } : prev
            );
            setIsEditingTitle(false);
        } catch (error) {
            console.error(error);
            alert(t("planner.errors.generic"));
        }
    }

    async function deleteList()
    {
        setShowListMenu(false)
        if (!canEdit) {
            alert(t("planner.errors.noDeleteList"));
            return;
        }
        const activeId= activeList.id
        try {
            const response= await authenticatedFetch(`${Conf.BACKEND_URL}/planner/deleteList`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({id:activeId})
            });

            if (response.status === 403) {
                alert(t("planner.errors.forbidden"));
                return;
            }

            if(!response.ok)
                throw new Error("Could not delete list.")

            const updatedList = userList.filter(item => item.id !== activeId);
            setActiveList(guardPage)
            setList(updatedList)
        }
        catch
        {
            alert(t("planner.errors.generic"));
        }
    }

    async function deleteTask(taskId: number)
    {
        if (!canEdit) {
            alert(t("planner.errors.noDeleteTask"));
            return;
        }
        try {
            const response= await authenticatedFetch(`${Conf.BACKEND_URL}/planner/deleteTask`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({id:taskId})
            });

            if (response.status === 403) {
                alert(t("planner.errors.forbidden"));
                return;
            }
            if(!response.ok)
                throw new Error("Could not delete task.")

            const updatedListTask = activeList.fullTasks.filter(item => item.id !== taskId);

            const updatedActiveList = {...activeList,fullTasks: updatedListTask};
            setActiveList(updatedActiveList);
            const newLists = [...userList];
            const index = newLists.findIndex(list => list.id === activeList.id);

            if (index !== -1) {
                newLists[index] = updatedActiveList;
                setList(newLists);
            }
        }
        catch
        {
            alert(t("planner.errors.generic"))
        }
    }

    function updateTask(task: Task) {
        setNewTitleTask(task.title);
        setEditingTaskId(task.id);
    }

    async function saveTaskTitle(task: Task) {
        try {
            const response = await authenticatedFetch(
                `${Conf.BACKEND_URL}/planner/updateTaskTitle`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        id: task.id,
                        newTitle: newTitleTask
                    })
                }
            );

            if (!response.ok)
                throw new Error("Error updating task title.");

            const answer: ServerTask = await response.json();
            const updatedTask: Task = { ...answer, desc: answer.desc ?? answer.description ?? "" };

            setActiveList(prev => ({
                ...prev,
                fullTasks: prev.fullTasks.map(t =>
                    t.id === updatedTask.id ? updatedTask : t
                )
            }));

            setList(prev => prev.map(list =>
                list.id === activeList.id
                    ? {
                        ...list,
                        fullTasks: list.fullTasks.map(t =>
                            t.id === updatedTask.id ? updatedTask : t
                        )
                    }
                    : list
            ));

            setEditingTaskId(null);

        } catch (error) {
            console.error(error);
        }
    }

    function addTaskButton()
    {
        createTask()
        setTaskName("");
        setShowTaskInput(current => !current)
        setShowListMenu(false)
    }

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
        if ( listMenuRef.current && !listMenuRef.current.contains(event.target as Node))
            {setShowListMenu(false);}
        if (taskInputRef.current && !taskInputRef.current.contains(event.target as Node))
            {setShowTaskInput(false);}
        if (listSearchRef.current && !listSearchRef.current.contains(event.target as Node))
            {setshowListResearch(false);}
        if (typeOfListRef.current && !typeOfListRef.current.contains(event.target as Node))
            {setShowTypeOfList(false);}
        if (
            importMenuRef.current &&
            !importMenuRef.current.contains(event.target as Node)
        ) {
            setShowImportMenu(false);
            setShowShareMenu(false);
        }
        if ( inputNewListRef.current && !inputNewListRef.current.contains(event.target as Node))
            {setShowNewList(false);}
        };
        
        document.addEventListener("mousedown", handleClickOutside);
        return () => {document.removeEventListener("mousedown", handleClickOutside);};
    }, []);

    useEffect(() => {
        if (showNewList)
            titleRef.current?.focus();
        }, [showNewList]);
    
    // collab: the list as the server has it, after another user's move won
    function showServerTasks(tasks: Task[]) {
        setActiveList(prev => ({...prev, fullTasks: tasks}));
        setList(prev => prev.map(list => list.id === activeList.id ? {...list, fullTasks: tasks} : list));
    }

    async function getSessionDisplay()
    {
        const session = await fetchPlannerSession();
        if (!session)
            return;
        setCurrentUserId(session.userId);
        setList(session.lists);
        return session.lists;
    }

    useEffect(() => {
        // collab: also refetched when another user changes the open list; the open list shows the fresh copy
        void fetchPlannerSession().then(session => {
            if (!session)
                return;
            setCurrentUserId(session.userId);
            setList(session.lists);
            setActiveList(prev => session.lists.find(list => list.id === prev.id) ?? prev)
        });
    }, [reloadKey]); // collab:

    async function handleDrop(targetTaskId: number) {
        if (draggedTaskId === null || draggedTaskId === targetTaskId)
            return;

        const tasks = [...activeList.fullTasks].sort((a, b) => a.position - b.position);

        const fromIndex = tasks.findIndex(t => t.id === draggedTaskId);
        const toIndex = tasks.findIndex(t => t.id === targetTaskId);

        if (fromIndex === -1 || toIndex === -1)
            return;

        const [movedTask] = tasks.splice(fromIndex, 1);
        tasks.splice(toIndex, 0, movedTask);

        const updatedTasks = tasks.map((task, index) => ({
            ...task,
            position: index
        }));

        setActiveList(prev => ({...prev,fullTasks: updatedTasks}));
        setList(prev => prev.map(list => list.id === activeList.id ? { ...list, fullTasks: updatedTasks } : list));

        // collab: refused when someone else moved first; show their order instead
        const saved = await saveTaskMoves(updatedTasks, activeList.fullTasks);
        if (saved.status === "conflict")
            showServerTasks(saved.tasks);
        setDraggedTaskId(null);
        setHoveredTaskId(null);
    }


    async function handleKanbanDrop(
        targetColumn: Task["column"],
        targetTaskId?: number
    ) {
        if (draggedTaskId === null) return;

        const tasks = [...activeList.fullTasks];

        // Mooved tasks
        const draggedTask = tasks.find(
            task => task.id === draggedTaskId
        );

        if (!draggedTask) return;

        // Task dest upon selected tasks
        const destinationTasks = tasks
            .filter(task =>
                task.column === targetColumn &&
                task.id !== draggedTaskId
            )
            .sort((a, b) => a.position - b.position);

        // Insert position
        const targetIndex = targetTaskId !== undefined
            ? destinationTasks.findIndex(t => t.id === targetTaskId)
            : destinationTasks.length;

        const insertIndex = targetIndex === -1
            ? destinationTasks.length
            : targetIndex;

        // Update column position
        destinationTasks.splice(insertIndex, 0, draggedTask);

        const updatedTasks = tasks.map(task => {
            if (task.id === draggedTaskId) {
                return {
                    ...task,
                    column: targetColumn,
                    position: insertIndex
                };
            }

            if (task.column === targetColumn) {
                const newPosition = destinationTasks.findIndex(
                    t => t.id === task.id
                );

                return {
                    ...task,
                    position: newPosition
                };
            }

            return task;
        });

        // Frontend
        setActiveList(prev => ({
            ...prev,
            fullTasks: updatedTasks
        }));

        setList(prev => prev.map(list =>
            list.id === activeList.id
                ? { ...list, fullTasks: updatedTasks }
                : list
        ));

        setDraggedTaskId(null);
        setHoveredColumn(null);
        setHoveredTaskId(null);

        // Backend
        // collab: refused when someone else moved first; show their order instead
        const saved = await saveTaskMoves(updatedTasks, activeList.fullTasks);
        if (saved.status === "conflict")
            showServerTasks(saved.tasks);
    }


    async function createList() {
        if (!listName.trim())
            return;
        const newType= typeOfListVar;
        try {
            const response = await authenticatedFetch(`${Conf.BACKEND_URL}/planner/createList`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({title: listName.trim(), typeOfList:newType})
            });

            if (!response.ok) {
                throw new Error("Error creating a list !");
            }
            const savedList = await response.json();
            const initTasks = {
                ...savedList.newList,
                id: savedList.id,
                fullTasks: []
            };

            setList(current => [...current, initTasks]);
            setActiveList(initTasks);
            setName("");
            setShowNewList(false);
            setTypeOfListVar("");
            return userList

        } catch (error) {
            console.error("Planner: could not create the list", error);
            alert(t("planner.errors.generic"));
        }
}

const saveListbutton = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
            createList();
            event.preventDefault();
        }
    };

const pressEnterTask = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
        event.preventDefault();
        createTask();
        setTaskName("");
    }
};

    const pressEnterTaskUpdate = async (
        event: React.KeyboardEvent<HTMLInputElement>
    ) => {
        if (event.key === "Enter") {
            const task = activeList.fullTasks.find(
                t => t.id === editingTaskId
            );

            if (!task)
                return;

            if (newTitleTask.trim() === task.title) {
                setEditingTaskId(null);
                return;
            }

            await saveTaskTitle(task);
        }
    };

    
 const toggleTaskStatus = async (taskId: number) => {
    try {
        const response = await authenticatedFetch(`${Conf.BACKEND_URL}/planner/completTask`,
        {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({id:taskId})
        });

        if(!response.ok)
            throw new Error("Error while completing task.");

        // The server's status wins: another user may have toggled the task too
        const { status }: { status: boolean } = await response.json()
        const withStatus = (tasks: Task[]) =>
            tasks.map(task => task.id === taskId ? { ...task, status } : task);

        setActiveList(prev => ({ ...prev, fullTasks: withStatus(prev.fullTasks) }));
        setList(prev => prev.map(list =>
            list.id === activeList.id ? { ...list, fullTasks: withStatus(list.fullTasks) } : list
        ));
    } catch (error) {
        console.error(error);
        alert(t("planner.errors.generic"));
    }
};

async function createTask() {
    if (!activeList || !taskName.trim())
        return;
    if (!canEdit) {
        alert(t("planner.errors.noCreateTask"));
        setShowTaskInput(false)
        return;
    }

    const newTask ={
        id: Date.now(),
        plannerId: activeList.id,
        title: taskName,
        desc: "",
        status: false, 
        column: "todo",
        position: activeList.fullTasks.length
    };
    
    try {
        const response = await authenticatedFetch(`${Conf.BACKEND_URL}/planner/createTask`,
        {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(newTask)
        });

        if(response.status === 403)
        {
            alert(t("planner.errors.forbidden"));
            return;
        }
        if (!response.ok) {
            throw new Error("Error creating a task !");
        }

        const savedTask: Task = await response.json();

        const updatedList= {
            ...activeList,
            fullTasks: [...activeList.fullTasks, savedTask]
        }

        setActiveList(updatedList);
        const index = userList.findIndex(list => list.id === activeList.id);
        if (index !== -1) {
            const newLists = [...userList];
            newLists[index] = updatedList;
            setList(newLists);
        }
        setTaskName("");
        
    } catch {
        alert(t("planner.errors.createTask"));
    }
}

async function createWeeklyTask(
    title: string,
    desc: string,
    dueDate: string
) {
    if (!title.trim() || !canEdit) return;

    const newTask = {
        plannerId: activeList.id,
        title: title.trim(),
        desc: desc.trim(),
        status: false,
        column: "todo" as const,
        position: activeList.fullTasks.filter(
            task => task.dueDate === dueDate
        ).length,
        dueDate
    };

    try {
        const response = await authenticatedFetch(
            `${Conf.BACKEND_URL}/planner/createTask`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(newTask)
            }
        );

        if (!response.ok) {
            throw new Error("Could not create weekly task");
        }

        const savedTask: Task = await response.json();

        const normalizedTask = {
            ...savedTask,
            desc: savedTask.desc ?? (savedTask as ServerTask).description ?? ""
        };

        setActiveList(prev => ({
            ...prev,
            fullTasks: [...prev.fullTasks, normalizedTask]
        }));

        setList(prev => prev.map(list =>
            list.id === activeList.id
                ? {
                    ...list,
                    fullTasks: [...list.fullTasks, normalizedTask]
                }
                : list
        ));

    } catch (error) {
        console.error("Weekly task creation error:", error);
        alert(t("planner.errors.createTask"));
    }
}


async function updateWeeklyTask(
    task: Task,
    title: string,
    desc: string
) {
    if (!canEdit || !title.trim()) return;

    try {
        const updatedTask = {
            ...task,
            title: title.trim(),
            desc: desc.trim()
        };

        const response = await authenticatedFetch(
            `${Conf.BACKEND_URL}/planner/updateTaskDetails`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    id: task.id,
                    desc: updatedTask.desc,
                    task: updatedTask
                })
            }
        );

        if (!response.ok) {
            throw new Error("Could not update task");
        }

        const answer = await response.json();

        const savedTask: Task = {
            ...answer,
            desc: answer.description ?? answer.desc ?? ""
        };

        setActiveList(prev => ({
            ...prev,
            fullTasks: prev.fullTasks.map(t =>
                t.id === savedTask.id ? savedTask : t
            )
        }));

        setList(prev => prev.map(list =>
            list.id === activeList.id
                ? {
                    ...list,
                    fullTasks: list.fullTasks.map(t =>
                        t.id === savedTask.id ? savedTask : t
                    )
                }
                : list
        ));

    } catch (error) {
        console.error(error);
        alert(t("planner.errors.updateTask"));
    }
}



function removeFilter()
{
    setFilterType("ALL");
    setSortType("NULL");
    setSearchListInput("");
    setCurrentPage(1);
}

function filterList() {
    return userList
        .filter(list =>
            list.title.toLowerCase().includes(searchListInput.toLowerCase())
        )
        .filter(list =>
            filterType === "ALL" || list.type === filterType
        )
        .sort((a, b) => {
            if (sortType === "AZ")
                return a.title.localeCompare(b.title);

            if (sortType === "ZA")
                return b.title.localeCompare(a.title);

            if(sortType==="NULL")
                    return 0;

            return 0;
        });
}


    const listTypes = [
        { id: "To-Do", icon: <ListChecks size={20} />, color: "text-blue-500", bg: "bg-blue-500/10", label: t("planner.todoList"), hint: t("planner.landing.todoHint") },
        { id: "Kanban", icon: <Kanban size={20} />, color: "text-purple-500", bg: "bg-purple-500/10", label: t("planner.kanban"), hint: t("planner.landing.kanbanHint") },
        { id: "Weekly", icon: <CalendarDays size={20} />, color: "text-green-500", bg: "bg-green-500/10", label: t("planner.weeklyPlanner"), hint: t("planner.landing.weeklyHint") },
    ];
    const recentLists = [...userList]
        .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
        .slice(0, 5);

    const filteredLists = filterList();
    const totalPages = Math.ceil(filteredLists.length / listsPerPage);
    const displayedLists = filteredLists.slice(
        (currentPage - 1) * listsPerPage,
        currentPage * listsPerPage
    );

    
return (
    <div className="planner-page min-h-screen flex flex-col">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-end gap-4 px-4 pt-6 pb-2 sm:px-6 lg:px-8">
            <div className="flex flex-row items-start gap-3 min-w-0" ref={inputNewListRef}>
                {showNewList && (
                    <>
                        <input
                            id="planner-new-list" name="listName" 
                            ref={titleRef}
                            className="w-48 text-left box-border"
                            type="text"
                            placeholder={t("planner.newListName")}
                            value={listName}
                            onChange={handleInputChange}
                            onKeyDown={saveListbutton}
                        />
                        <button className="addList" onClick={createList}>
                            {t("planner.save")}
                        </button>
                    </>
                )}
            </div>

            <div className="flex flex-row items-center gap-5 shrink-0" ref={importMenuRef}>
                <div className="relative" ref={typeOfListRef}>
                    <div className="flex flex-row items-center justify-center gap-5" ref={importShareRef}>
                        <button className="btn btn-primary" onClick={openMenu}>
                            {t("planner.new")}
                        </button>
                        <button className="btn btn-outline" onClick={toggleImportMenu}>
                            {t("planner.opt")}
                        </button>
                        <button className="btn btn-outline" onClick={toggleShareMenu}>
                            {t("planner.share")}
                        </button>
                    </div>

                    {showTypeOfList && (
                        <div className="absolute top-full left-0 mt-2 flex flex-col bg-base-100 shadow-lg rounded-lg border p-2 z-50 min-w-[170px]">
                            <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={() => inputNewList("To-Do")}>
                                {t("planner.todoList")}
                            </button>
                            <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={() => inputNewList("Kanban")}>
                                {t("planner.kanban")}
                            </button>
                            <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={() => inputNewList("Weekly")}>
                                {t("planner.weeklyPlanner")}
                            </button>
                        </div>
                    )}

                    {showImportMenu && (
                        <div className="absolute top-full left-0 mt-2 flex flex-col bg-base-100 shadow-lg rounded-lg border p-2 z-50 min-w-[170px]">
                            <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={() => handlePlannerAction("import")}>
                                {t("planner.import")}
                            </button>
                            <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={() => handlePlannerAction("export")}>
                                {t("planner.export")}
                            </button>
                            
                        </div>
                    )}

                    {showShareMenu && (
                        <div className="absolute top-full left-0 mt-2 flex flex-col bg-base-100 shadow-lg rounded-lg border p-2 z-50 min-w-[170px]">
                            <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={() => handlePlannerAction("invite")}>
                                {t("planner.invite")}
                            </button>
                            <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={() => handlePlannerAction("send")}>
                                {t("planner.send")}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>

        <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-6 px-4 sm:px-6 lg:flex-row lg:gap-8 lg:px-8">
            <div className="flex flex-col gap-3 py-4 items-start w-full lg:w-[260px] shrink-0" ref={listSearchRef}>
                <div className="flex flex-row items-center gap-2">
                    <h1 className="txt text-3xl font-black whitespace-nowrap underline underline-offset-8">
                        {t("planner.title")}:
                    </h1>
                    <button
                        type="button"
                        onClick={() => setshowListResearch(!showListResearch)}
                        className="p-2 rounded-lg hover:bg-gray-500/15 transition-colors"
                        title={t("planner.searchLists")}
                        aria-label={t("planner.searchLists")}
                        aria-expanded={showListResearch}
                    >
                        <Search size={20} />
                    </button>
                </div>

                <div className="flex flex-col gap-4 pl-2 pr-4 py-4 items-start w-full max-h-[50vh] overflow-y-auto lg:max-h-[calc(100dvh-16rem)] lg:border-r-2 lg:border-base-content/20">
                    {showListResearch && (
                        <div className="flex-col items-center gap-1 w-full">
                            <div>
                                <input
                                    type="text"
                                    placeholder={t("planner.search")}
                                    value={searchListInput}
                                    onChange={e => { setSearchListInput(e.target.value); setCurrentPage(1); }}
                                    className="min-w-0 w-full p-2 text-sm rounded-lg border border-gray-400/40 bg-gray-500/10 outline-none focus:border-blue-500"
                                />
                            </div>

                            <div className="flex items-center gap-1 w-full">
                                <button type="button" onClick={() => { setFilterType("To-Do"); setSortType("NULL"); setCurrentPage(1); }} className={`p-2 rounded-lg transition-colors shrink-0 ${filterType === "To-Do" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title={t("planner.todoList")} aria-label={t("planner.todoList")} aria-pressed={filterType === "To-Do"}>
                                    <ListChecks size={18} />
                                </button>
                                <button type="button" onClick={() => { setFilterType("Kanban"); setSortType("NULL"); setCurrentPage(1); }} className={`p-2 rounded-lg transition-colors shrink-0 ${filterType === "Kanban" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title={t("planner.kanban")} aria-label={t("planner.kanban")} aria-pressed={filterType === "Kanban"}>
                                    <Kanban size={18} />
                                </button>
                                <button type="button" onClick={() => { setFilterType("Weekly"); setSortType("NULL"); setCurrentPage(1); }} className={`p-2 rounded-lg transition-colors shrink-0 ${filterType === "Weekly" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title={t("planner.weeklyPlanner")} aria-label={t("planner.weeklyPlanner")} aria-pressed={filterType === "Weekly"}>
                                    <CalendarDays size={18} />
                                </button>
                                <button type="button" onClick={() => { setSortType("AZ"); setCurrentPage(1); }} className={`p-2 rounded-lg transition-colors shrink-0 ${sortType === "AZ" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title={t("planner.sortAZ")} aria-label={t("planner.sortAZ")}>
                                    <ArrowDownAZ size={18} />
                                </button>
                                <button type="button" onClick={() => { setSortType("ZA"); setCurrentPage(1); }} className={`p-2 rounded-lg transition-colors shrink-0 ${sortType === "ZA" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title={t("planner.sortZA")} aria-label={t("planner.sortZA")}>
                                    <ArrowUpZA size={18} />
                                </button>
                                <button type="button" onClick={removeFilter} className={`p-2 rounded-lg transition-colors shrink-0 ${sortType === "NULL" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title={t("planner.resetFilters")} aria-label={t("planner.resetFilters")}>
                                    <FilterX size={18} />
                                </button>
                            </div>
                        </div>
                    )}

                    {displayedLists.map(list => {
                        const typeConfig = {
                            "To-Do": {
                                icon: <ListChecks size={18} />,
                                color: "text-blue-500",
                                bg: "bg-blue-500/10",
                                label: t("planner.todoList")
                            },
                            "Kanban": {
                                icon: <Kanban size={18} />,
                                color: "text-purple-500",
                                bg: "bg-purple-500/10",
                                label: t("planner.kanban")
                            },
                            "Weekly": {
                                icon: <CalendarDays size={18} />,
                                color: "text-green-500",
                                bg: "bg-green-500/10",
                                label: t("planner.weeklyPlanner")
                            }
                        };

                        const config = typeConfig[list.type as keyof typeof typeConfig];

                        return (
                            <button
                                key={list.id}
                                type="button"
                                onClick={() => openList(list)}
                                className="flex items-center gap-3 w-full p-2 rounded-lg hover:bg-base-200 transition-colors text-left"
                            >
                                <div className={`p-2 rounded-lg ${config?.bg ?? "bg-base-200"} ${config?.color ?? ""}`}>
                                    {config?.icon ?? <ListChecks size={18} />}
                                </div>

                                <div className="flex flex-col min-w-0 flex-1">
                                    <span className="text-base font-semibold truncate">
                                        {list.title}
                                    </span>
                                    <span className={`text-xs ${config?.color ?? "text-base-content/50"}`}>
                                        {config?.label ?? list.type}
                                    </span>
                                </div>
                            </button>
                        );
                    })}

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-center gap-3 w-full mt-4">

                            <button
                                type="button"
                                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                disabled={currentPage === 1}
                                className="px-3 py-2 rounded-lg border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-base-200"
                            >
                                ←
                            </button>

                            <span className="text-sm font-medium">
                                {currentPage} / {totalPages}
                            </span>

                            <button
                                type="button"
                                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                disabled={currentPage === totalPages}
                                className="px-3 py-2 rounded-lg border disabled:opacity-40 disabled:cursor-not-allowed hover:bg-base-200"
                            >
                                →
                            </button>

                        </div>
                    )}
                </div>
            </div>

            <div className="flex flex-col gap-4 py-4 flex-1 min-w-0">
                {activeList.id === -1 && (
                    <section className="mx-auto flex w-full max-w-3xl flex-col gap-8 py-4">
                        <div className="text-center">
                            <h2 className="txt text-3xl font-bold">{t("planner.landing.title")}</h2>
                            <p className="mt-2 text-base-content/60">
                                {userList.length === 0 ? t("planner.landing.noLists") : t("planner.landing.subtitle")}
                            </p>
                        </div>

                        <div>
                            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-base-content/60">
                                {t("planner.landing.create")}
                            </h3>
                            <div className="grid gap-3 sm:grid-cols-3">
                                {listTypes.map(type => (
                                    <button
                                        key={type.id}
                                        type="button"
                                        onClick={() => inputNewList(type.id)}
                                        className="flex flex-col items-start gap-2 rounded-2xl border border-base-content/10 bg-base-200 p-4 text-left transition-colors hover:border-primary hover:bg-base-300"
                                    >
                                        <span className="flex w-full items-center justify-between">
                                            <span className={`rounded-lg p-2 ${type.bg} ${type.color}`}>{type.icon}</span>
                                            <Plus aria-hidden="true" size={18} className="opacity-50" />
                                        </span>
                                        <span className="font-semibold">{type.label}</span>
                                        <span className="text-sm text-base-content/60">{type.hint}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {recentLists.length > 0 && (
                            <div>
                                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-base-content/60">
                                    {t("planner.landing.recent")}
                                </h3>
                                <ul className="flex flex-col gap-2">
                                    {recentLists.map(list => {
                                        const type = listTypes.find(item => item.id === list.type);
                                        return (
                                            <li key={list.id}>
                                                <button
                                                    type="button"
                                                    onClick={() => openList(list)}
                                                    className="flex w-full items-center gap-3 rounded-xl border border-base-content/10 p-3 text-left transition-colors hover:bg-base-200"
                                                >
                                                    <span className={`rounded-lg p-2 ${type?.bg ?? "bg-base-200"} ${type?.color ?? ""}`}>
                                                        {type?.icon ?? <ListChecks size={20} />}
                                                    </span>
                                                    <span className="min-w-0 flex-1">
                                                        <span className="block truncate font-semibold">{list.title}</span>
                                                        <span className="text-xs text-base-content/60">{type?.label ?? list.type}</span>
                                                    </span>
                                                    <span className="badge badge-ghost shrink-0">
                                                        {t("planner.landing.tasks", { count: list.fullTasks.length })}
                                                    </span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}
                    </section>
                )}

                {activeList.id !== -1 && (
                    <>
                        {activeList.title.trim().length > 0 && (
                            <div className="flex items-center justify-center gap-4 mb-0">
                                {activeList.id !== -1 && isEditingTitle ? (
                                    <input
                                        id="planner-list-title" name="listTitle"
                                        type="text"
                                        value={newTitle}
                                        onChange={(e) => setNewTitle(e.target.value)}
                                        onBlur={() => setIsEditingTitle(false)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                updateListTitle(newTitle);
                                            }
                                        }}
                                        autoFocus
                                        className="text-3xl font-bold underline underline-offset-8"
                                    />
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => { if (canEdit) setIsEditingTitle(true); }}
                                        className={`txt text-3xl font-bold underline underline-offset-8 ${canEdit ? "" : "cursor-default"}`}
                                    >
                                        {activeList.title}
                                    </button>
                                )}

                                <div className="relative" ref={listMenuRef}>
                                    <button
                                        type="button"
                                        className="btn btn-ghost btn-square"
                                        onClick={toggleListMenu}
                                        title={t("planner.listMenu")}
                                        aria-label={t("planner.listMenu")}
                                        aria-expanded={showListMenu}
                                    >
                                        <EllipsisVertical size={20} />
                                    </button>

                                    <button
                                        type="button"
                                        className="btn btn-ghost btn-circle text-error hover:bg-error/10"
                                        onClick={closeList}
                                        title={t("planner.closeList")}
                                    >
                                        <X size={20} />
                                    </button>

                                    {showListMenu && (
                                        <div className="absolute left-full top-0 ml-3 flex flex-col bg-base-100 shadow-lg rounded-lg border p-2 z-50 min-w-[170px]">
                                            {canEdit && (
                                                <>
                                                    <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={addTaskButton}>
                                                        {t("planner.addTask")}
                                                    </button>
                                                    <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={deleteList}>
                                                        {t("planner.deleteList")}
                                                    </button>
                                                    <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={renameList}>
                                                        {t("planner.renameList")}
                                                    </button>
                                                </>
                                            )}
                                            <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={openListPermissions}>
                                                {t("planner.infos")}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        <ListViewers viewers={viewers} />

                        <div ref={taskInputRef}>
                            {showTaskInput && (
                                <>
                                    <input
                                        id="planner-task-title" name="taskTitle"
                                        type="text"
                                        className="input input-bordered w-4/5"
                                        placeholder={t("planner.writeTasks")}
                                        value={taskName}
                                        onChange={(event) => setTaskName(event.target.value)}
                                        onKeyDown={pressEnterTask}
                                        autoFocus
                                    />
                                    <button className="btn btn-primary" onClick={addTaskButton}>
                                        {t("planner.addTask")}
                                    </button>
                                </>
                            )}
                        </div>
{activeList.type === "Weekly" ? (
    <WeeklyView
        tasks={activeList.fullTasks}
        onToggle={toggleTaskStatus}
        onDelete={deleteTask}
        onDated={(taskId, dueDate) =>
            showServerTasks(
            activeList.fullTasks.map(task =>
                task.id === taskId
                ? { ...task, dueDate }
                : task
                )
            )
        }
        onConflict={() => setReloadKey(key => key + 1)}
        onCreateTask={createWeeklyTask}
        onUpdateTask={updateWeeklyTask}
        canEdit={canEdit}
        onReordered={(reorderedTasks) => {
        const updatedTasks = activeList.fullTasks.map(task => {
            const reordered = reorderedTasks.find(t => t.id === task.id)
            return reordered ? { ...task, position: reordered.position } : task
        })

        setActiveList(prev => ({
            ...prev,
            fullTasks: updatedTasks
        }))

        setList(prev => prev.map(list =>
            list.id === activeList.id
            ? { ...list, fullTasks: updatedTasks }
            : list
        ))
        }}
    />
) : activeList.type === "Kanban" ? (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
        {[
            { id: "todo", title: t("planner.toDo") },
            { id: "progress", title: t("planner.inProgress") },
            { id: "done", title: t("planner.done") }
        ].map(column => (
            <div
                key={column.id}
                onDragOver={(e) => {
                    e.preventDefault();
                    setHoveredColumn(column.id);
                }}
                onDragLeave={() => setHoveredColumn(null)}
                onDrop={() =>
                    handleKanbanDrop(column.id as Task["column"])
                }
                className={`rounded-xl p-4 min-h-[300px] max-h-[65vh] overflow-y-auto transition-colors ${
                    hoveredColumn === column.id
                        ? "bg-green-500/20 border-2 border-green-500"
                        : "bg-base-200"
                }`}
            >
                <h2 className="text-xl font-bold mb-4">
                    {column.title}
                </h2>

                <div className="flex flex-col gap-3 flex-1 min-h-0 overflow-y-auto">
                    {activeList.fullTasks
                        .filter(task => task.column === column.id)
                        .sort((a, b) => a.position - b.position)
                        .map(task => (
                            <div
                                key={task.id}
                                draggable
                                onDragStart={() => handleDragStart(task.id)}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setHoveredTaskId(task.id);
                                }}
                                onDragLeave={() => setHoveredTaskId(null)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleKanbanDrop(
                                        column.id as Task["column"],
                                        task.id
                                    );
                                }}
                                onDragEnd={() => {
                                    setDraggedTaskId(null);
                                    setHoveredTaskId(null);
                                    setHoveredColumn(null);
                                }}
                                className={`bg-base-100 p-3 rounded-lg shadow cursor-grab transition-all ${
                                    draggedTaskId === task.id
                                        ? "opacity-40"
                                        : "opacity-100"
                                } ${
                                    hoveredTaskId === task.id
                                        ? "border-2 border-green-500"
                                        : ""
                                }`}
                            >
                                <div className="flex justify-between items-start gap-2">
                                    <h3 className="font-semibold">
                                        {task.title}
                                    </h3>

                                    <div className="w-8 h-8 shrink-0 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs font-bold">
                                        {task.owner
                                            ? task.owner.slice(0, 2).toUpperCase()
                                            : "?"}
                                    </div>
                                </div>

                                <div className="flex justify-end mt-3">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            openTaskDetails(task);
                                        }}
                                        className="btn btn-sm btn-outline"
                                    >
                                        {t("planner.openTask")}
                                    </button>
                                </div>
                            </div>
                        ))}
                </div>
            </div>
        ))}
    </div>
) : activeList.fullTasks.length === 0 ? (
    <p className="text-xl text-gray-500 text-center">
        {t("planner.emptyTasks")}
    </p>
) : (
    <div className="flex flex-col gap-3 w-full min-w-0 max-h-[65vh] overflow-y-auto pr-3 items-center">
        {[...activeList.fullTasks]
            .sort((a, b) => a.position - b.position)
            .map(task => (
                <div
                    key={task.id}
                    className="flex flex-row items-center gap-3 w-4/5 min-w-0"
                >
                    <div
                        draggable
                        onDragStart={() => handleDragStart(task.id)}
                        onDragOver={(e) => {
                            e.preventDefault();
                            setHoveredTaskId(task.id);
                        }}
                        onDragLeave={() => setHoveredTaskId(null)}
                        onDrop={() => handleDrop(task.id)}
                        onDragEnd={() => {
                            setDraggedTaskId(null);
                            setHoveredTaskId(null);
                        }}
                        className={`flex items-center justify-between gap-4 p-3 border rounded-lg w-4/5 min-w-0 shrink-0 cursor-grab transition-all duration-200 ${
                            draggedTaskId === task.id
                                ? "opacity-40"
                                : "opacity-100"
                        } ${
                            hoveredTaskId === task.id &&
                            draggedTaskId !== task.id
                                ? "border-green-500 bg-green-500/20 scale-[1.01]"
                                : ""
                        }`}
                    >
                        <div className="flex-1 min-w-0">
                            {editingTaskId === task.id ? (
                                <input
                                    type="text"
                                    value={newTitleTask}
                                    className="w-full min-w-0 px-0 py-1 text-base sm:text-xl font-semibold bg-transparent border-0 border-b border-blue-500 outline-none"
                                    onChange={(event) =>
                                        setNewTitleTask(event.target.value)
                                    }
                                    onKeyDown={pressEnterTaskUpdate}
                                    autoFocus
                                />
                            ) : (
                                <h3
                                    className={`txt text-base sm:text-xl font-semibold break-words ${
                                        task.status
                                            ? "line-through text-gray-400"
                                            : ""
                                    }`}
                                >
                                    {task.title}
                                </h3>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => toggleTaskStatus(task.id)}
                            aria-pressed={task.status}
                            className={`shrink-0 w-7 h-7 rounded-md border-2 flex items-center justify-center ${
                                task.status
                                    ? "bg-green-500 border-green-500 text-white"
                                    : "bg-white border-gray-400 hover:border-green-500"
                            }`}
                        >
                            {task.status && (
                                <span className="text-sm font-bold">✓</span>
                            )}
                        </button>
                    </div>

                    {canEdit && (
                        <div className="flex shrink-0 gap-1">
                            <button
                                type="button"
                                onClick={() => updateTask(task)}
                                className="btn btn-ghost btn-sm btn-square"
                                title={t("planner.update")}
                                aria-label={`${t("planner.update")}: ${task.title}`}
                            >
                                <Pencil size={18} />
                            </button>
                            <button
                                type="button"
                                onClick={() => deleteTask(task.id)}
                                className="btn btn-ghost btn-sm btn-square text-error"
                                title={t("planner.delete")}
                                aria-label={`${t("planner.delete")}: ${task.title}`}
                            >
                                <Trash2 size={18} />
                            </button>
                        </div>
                    )}
                </div>
            ))}
    </div>
)}
{showTaskDetails && selectedTask && (
    <TaskDetails
        task={selectedTask}
        authorizedUsers={taskAuthorizedUsers}
        canEdit={canEdit}
        onClose={closeTaskDetails}
        onChange={(updatedTask) => {
            setSelectedTask(updatedTask);
        }}
    />
)}

{showListPermissions && activeList.id !== -1 && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <ListPermissions
            listId={activeList.id}
            title={activeList.title}
            owner={activeList.owner}
            ownerId={activeList.ownerId}
            createdAt={activeList.createdAt}
            updatedAt={activeList.updatedAt}
            isPrivate={activeList.private}
            allowedToRead={readUsers}
            allowedToModify={modifyUsers}
            canEdit={canEdit}
            onClose={() => setShowListPermissions(false)}
            onPermissionChange={handlePermissionChange}
        />
    </div>
)}
            </>
        )}
        </div>

        {plannerAction !== null && (
            <ImportExportModal
                lists={userList}
                action={plannerAction}
                onClose={() => setPlannerAction(null)}
                onImported={async () => {
                    await getSessionDisplay();
                }}
            />
        )}
    </div>
    <footer className="w-full mt-auto py-6 px-8 border-t border-gray-700">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">

            <p className="text-sm text-gray-400">
                © 2026 Peerly - {t("planner.allRightsReserved")}
            </p>

            <div className="flex gap-5 text-sm">

                <button
                    type="button"
                    onClick={() => setLegalPage("privacy")}
                    className="hover:text-primary"
                >
                    {t("planner.privacyPolicy")}
                </button>

                <button
                    type="button"
                    onClick={() => setLegalPage("terms")}
                    className="hover:text-primary"
                >
                    {t("planner.termsOfUse")}
                </button>

            </div>
        </div>
    </footer>

    {legalPage && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">

            <div className="bg-base-100 text-base-content rounded-xl shadow-xl w-full max-w-3xl max-h-[85vh] flex flex-col">

                <div className="flex justify-between items-center p-5 border-b">

                    <h2 className="text-xl font-bold">
                        {legalPage === "privacy"
                            ? t("planner.privacyPolicy")
                            : t("planner.termsOfUse")}
                    </h2>

                    <button
                        type="button"
                        onClick={() => setLegalPage(null)}
                        className="btn btn-ghost btn-sm"
                    >
                        ✕
                    </button>

                </div>

                <div className="p-6 overflow-y-auto">

                    {legalPage === "privacy" ? (
                        <PrivacyPolicy />
                    ) : (
                        <TermsOfUse />
                    )}

                </div>

            </div>
        </div>
    )}
</div>
);

}

export default Planner;