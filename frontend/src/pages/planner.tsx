import { useState } from "react"
import { useRef, useEffect } from "react";
import Conf from '../config'
import { authenticatedFetch } from "../utils/authenticatedFetch";
import { saveTaskMoves } from "../services/plannerMoves"; // collab:
import { usePlannerRoom } from "../hooks/usePlannerRoom"; // collab:
import ListViewers from "../components/planner/ListViewers"; // collab:
import WeeklyView from "../components/planner/WeeklyView"; // collab:
import PlannerBulkActions from "../components/planner/PlannerBulkActions";
import { Search, ArrowDownAZ, ArrowUpZA, ListChecks, Kanban, CalendarDays, X, FilterX, EllipsisVertical, Pencil, Trash2, Plus, ChevronLeft, ChevronRight, GripVertical, Users } from "lucide-react";
import ListPermissions from "../components/ListPermissions";
import TaskDetails from "../components/TaskDetails";
import ImportExportModal from "../components/ImportExportModal";
import { useTranslation } from "react-i18next";
import PrivacyPolicy from "../components/PrivacyPolicy";
import type { PlannerTask } from "../types/planner";
import TermsOfUse from "../components/TermsOfUse";
import { isValidTitle, isValidTitleEdit, TITLE_MAX_LENGTH } from "../utils/plannerTitle";

type AuthorizedUser = {
    id: number;
    username: string;
};

type Task = PlannerTask;

type listResponse ={
  id: number,
  title: string,
  ownerId: number,
  owner: string, 
  private: boolean,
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
    // The open list as of the last render, read when the lists come back from the server
    const activeListRef = useRef(activeList);
    useEffect(() => {
        activeListRef.current = activeList;
    }, [activeList]);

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
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedListIds, setSelectedListIds] = useState<Set<number>>(() => new Set());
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

    const canEdit = currentUserId === activeList.ownerId || activeList.allowedToModify.includes(currentUserId);
    const canManagePermissions = currentUserId === activeList.ownerId;
    const canSelectList = (list: listResponse) =>
        currentUserId > 0 && (list.ownerId === currentUserId || list.allowedToModify.includes(currentUserId));
    const selectedLists = userList.filter(list => selectedListIds.has(list.id) && canSelectList(list));

    function toggleSelection(id: number) {
        setSelectedListIds(current => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }

    function completeBulkAction(action: "deleteList" | "invite", ids: number[]) {
        const completed = new Set(ids);
        setSelectedListIds(current => new Set([...current].filter(id => !completed.has(id))));
        if (action === "deleteList") {
            setList(current => current.filter(list => !completed.has(list.id)));
            if (completed.has(activeList.id)) closeList();
        }
    }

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
    // A changed title that is too short stays in the dialog, which says why
    if (!isValidTitleEdit(selectedTask.title, selectedTaskOriginalTitle))
        return;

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
                alert(t("planner.errors.generic"));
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

    // async function handlePermissionChange(
    //     userId: number,
    //     permission: "allowedToRead" | "allowedToModify",
    //     checked: boolean
    // ) {
    //     // Save old state for rollBack
    //     const previousList = activeList;
    //     const previousReadUsers = readUsers;
    //     const previousModifyUsers = modifyUsers;

    //     // Get current permission
    //     const currentIds = previousList[permission] ?? [];

    //     // Add or Remove user
    //     const updatedIds = checked
    //         ? [...new Set([...currentIds, userId])]
    //         : currentIds.filter(id => id !== userId);

    //     // Build new list
    //     const updatedList: listResponse = {
    //         ...previousList,
    //         [permission]: updatedIds
    //     };

    //     // Update allowed user
    //     const updatedReadUsers =
    //         permission === "allowedToRead"
    //             ? checked
    //                 ? [...previousReadUsers, ...previousModifyUsers.filter(u =>
    //                     u.id === userId && !previousReadUsers.some(r => r.id === userId)
    //                 )].filter((u, i, arr) =>
    //                     arr.findIndex(x => x.id === u.id) === i
    //                 )
    //                 : previousReadUsers.filter(u => u.id !== userId)
    //             : previousReadUsers;

    //     const updatedModifyUsers =
    //         permission === "allowedToModify"
    //             ? checked
    //                 ? [...previousModifyUsers, ...previousReadUsers.filter(u =>
    //                     u.id === userId && !previousModifyUsers.some(m => m.id === userId)
    //                 )].filter((u, i, arr) =>
    //                     arr.findIndex(x => x.id === u.id) === i
    //                 )
    //                 : previousModifyUsers.filter(u => u.id !== userId)
    //             : previousModifyUsers;

    //     //Update front
    //     setActiveList(updatedList);

    //     setList(prev =>
    //         prev.map(list =>
    //             list.id === updatedList.id ? updatedList : list
    //         )
    //     );

    //     setReadUsers(updatedReadUsers);
    //     setModifyUsers(updatedModifyUsers);

    //     //Update back
    //     try {
    //         const response = await authenticatedFetch(
    //             `${Conf.BACKEND_URL}/planner/updatePermissions`,
    //             {
    //                 method: "POST",
    //                 credentials: "include",
    //                 headers: {
    //                     "Content-Type": "application/json"
    //                 },
    //                 body: JSON.stringify({
    //                     listId: activeList.id,
    //                     userId: userId,
    //                     permission: permission,
    //                     checked: checked
    //                 })
    //             }
    //         );

    //         if (response.status === 403) {
    //             alert(response.statusText);
    //             return;
    //         }
    //         if (response.status === 404) {
    //             alert("List not found");
    //             return;
    //         }
    //         if (response.status === 400) {
    //             alert("Invalide Permissions.");
    //             return;
    //         }

    //         if (!response.ok) {
    //             throw new Error("Could not update permissions");
    //         }
    //     } catch {
    //         alert("Something went wrong: Couldn't update permission.");
            
    //         // Rollback frontend
    //         setActiveList(previousList);
    //         setList(prev =>
    //             prev.map(list =>
    //                 list.id === previousList.id ? previousList : list
    //             )
    //         );

    //         setReadUsers(previousReadUsers);
    //         setModifyUsers(previousModifyUsers);
    //     }
    // }


    async function handlePermissionChange(
        userId: number,
        permission: "allowedToRead" | "allowedToModify",
        checked: boolean
    ) {
        if (!canManagePermissions) {
            alert(t("planner.errors.ownerPermissions"));
            return;
        }

        const previousList = activeList;
        const previousReadUsers = readUsers;
        const previousModifyUsers = modifyUsers;

        // Same rule as the server (nextMembership): modifying implies reading, and
        // removing read removes both
        const wasReader = previousList.allowedToRead.includes(userId);
        const wasModifier = previousList.allowedToModify.includes(userId);
        const isModifier = permission === "allowedToModify" ? checked : checked && wasModifier;
        const isReader = permission === "allowedToRead" ? checked : checked || wasReader;

        const withId = (ids: number[], on: boolean) =>
            on ? [...new Set([...ids, userId])] : ids.filter(id => id !== userId);
        const user = [...previousReadUsers, ...previousModifyUsers].find(u => u.id === userId);
        const withUser = (users: AuthorizedUser[], on: boolean) => {
            const others = users.filter(u => u.id !== userId);
            return on && user ? [...others, user] : others;
        };

        const updatedList: listResponse = {
            ...previousList,
            allowedToRead: withId(previousList.allowedToRead, isReader),
            allowedToModify: withId(previousList.allowedToModify, isModifier)
        };
        const updatedReadUsers = withUser(previousReadUsers, isReader);
        const updatedModifyUsers = withUser(previousModifyUsers, isModifier);

        setActiveList(updatedList);
        setList(prev =>
            prev.map(list =>
                list.id === updatedList.id ? updatedList : list
            )
        );

        setReadUsers(updatedReadUsers);
        setModifyUsers(updatedModifyUsers);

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
                        listId: previousList.id,
                        userId,
                        permission,
                        checked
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
                        newTitle: newTitleTask.trim()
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

    function openTaskInput()
    {
        setShowTaskInput(true);
        setShowListMenu(false);
    }

    function submitNewTask()
    {
        void createTask();
        setTaskName("");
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
    // Changes the tasks of the open list in both copies (the open list and the
    // sidebar's). Functional: several changes in a row each see the previous one.
    function updateOpenTasks(change: (tasks: Task[]) => Task[]) {
        const listId = activeList.id;
        setActiveList(prev => prev.id === listId ? { ...prev, fullTasks: change(prev.fullTasks) } : prev);
        setList(prev => prev.map(list => list.id === listId ? { ...list, fullTasks: change(list.fullTasks) } : list));
    }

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

    // useEffect(() => {
    //     // collab: also refetched when another user changes the open list; the open list shows the fresh copy
    //     void fetchPlannerSession().then(session => {
    //         if (!session)
    //             return;
    //         setCurrentUserId(session.userId);
    //         setList(session.lists);
    //         setActiveList(prev => session.lists.find(list => list.id === prev.id) ?? prev)
    //     });
    // }, [reloadKey]); // collab:

//Update for closing activeList upon cancellation of right.
    useEffect(() => {
        void fetchPlannerSession().then(session => {
            if (!session)
                return;

            setCurrentUserId(session.userId);
            setList(session.lists);

            // No list open: nothing to refresh
            const openId = activeListRef.current.id;
            if (openId === -1)
                return;

            const refreshedList = session.lists.find(list => list.id === openId);
            const hasAccess =
                refreshedList &&
                (
                    refreshedList.ownerId === session.userId ||
                    refreshedList.allowedToRead.includes(session.userId) ||
                    refreshedList.allowedToModify.includes(session.userId)
                );

            if (refreshedList && hasAccess) {
                setActiveList(prev => prev.id === openId ? refreshedList : prev);
                return;
            }

            // The user lost access to the open list: close it and everything opened on it
            setActiveList(prev => prev.id === openId ? guardPage : prev);
            setSelectedTask(null);
            setShowTaskDetails(false);
            setShowListPermissions(false);
            setShowListMenu(false);
            setShowTaskInput(false);
        });
    }, [reloadKey]);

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
        if (!isValidTitle(listName))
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
            // Too short: the input stays open and says why
            if (!isValidTitle(newTitleTask))
                return;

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
    if (!activeList || !isValidTitle(taskName))
        return;
    if (!canEdit) {
        alert(t("planner.errors.noCreateTask"));
        setShowTaskInput(false)
        return;
    }

    const newTask ={
        id: Date.now(),
        plannerId: activeList.id,
        title: taskName.trim(),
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



function toggleFilterType(type: string)
{
    setFilterType(current => current === type ? "ALL" : type);
    setCurrentPage(1);
}

function toggleSort(sort: string)
{
    setSortType(current => current === sort ? "NULL" : sort);
    setCurrentPage(1);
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

            return 0;
        });
}


    const listTypes = [
        { id: "To-Do", Icon: ListChecks, color: "text-blue-500", bg: "bg-blue-500/10", label: t("planner.todoList"), hint: t("planner.landing.todoHint") },
        { id: "Kanban", Icon: Kanban, color: "text-purple-500", bg: "bg-purple-500/10", label: t("planner.kanban"), hint: t("planner.landing.kanbanHint") },
        { id: "Weekly", Icon: CalendarDays, color: "text-green-500", bg: "bg-green-500/10", label: t("planner.weeklyPlanner"), hint: t("planner.landing.weeklyHint") },
    ];
    const typeOf = (id: string) => listTypes.find(item => item.id === id);
    const filtersActive = filterType !== "ALL" || sortType !== "NULL" || searchListInput !== "";
    const openTasks = activeList.fullTasks;
    const doneCount = openTasks.filter(task => task.status).length;

    const recentLists = [...userList]
        .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
        .slice(0, 5);

    const filteredLists = filterList();
    const totalPages = Math.ceil(filteredLists.length / listsPerPage);
    const displayedLists = filteredLists.slice(
        (currentPage - 1) * listsPerPage,
        currentPage * listsPerPage
    );

    // Shown once something is typed: an empty field needs no warning
    const listNameTooShort = listName.trim() !== "" && !isValidTitle(listName);
    const taskNameTooShort = taskName.trim() !== "" && !isValidTitle(taskName);
    const listTitleTooShort = !isValidTitleEdit(newTitle, activeList.title);
    // The title the task had when its dialog opened (an imported one may be short)
    const selectedTaskOriginalTitle = activeList.fullTasks.find(task => task.id === selectedTask?.id)?.title
        ?? selectedTask?.title ?? "";

return (
    <div className="planner-page min-h-screen flex flex-col">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-end gap-4 px-4 pt-6 pb-2 sm:px-6 lg:px-8">
            <div className="flex min-w-0 max-w-full flex-wrap items-start gap-3" ref={inputNewListRef}>
                {showNewList && (
                    <>
                        <input
                            id="planner-new-list" name="listName" 
                            ref={titleRef}
                            className="box-border w-48 max-w-full min-w-0 text-left"
                            type="text"
                            placeholder={t("planner.newListName")}
                            value={listName}
                            maxLength={TITLE_MAX_LENGTH}
                            onChange={handleInputChange}
                            onKeyDown={saveListbutton}
                            aria-invalid={listNameTooShort}
                            aria-describedby={listNameTooShort ? "planner-new-list-error" : undefined}
                        />
                        <button className="addList" onClick={createList} disabled={!isValidTitle(listName)}>
                            {t("planner.save")}
                        </button>
                        {listNameTooShort && (
                            <p id="planner-new-list-error" className="w-full text-xs text-error" role="alert">
                                {t("planner.errors.titleLength")}
                            </p>
                        )}
                    </>
                )}
            </div>

            <div className="min-w-0 max-w-full" ref={importMenuRef}>
                <div className="relative" ref={typeOfListRef}>
                    <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-5" ref={importShareRef}>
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
            <aside className="flex w-full shrink-0 flex-col gap-3 py-4 lg:w-[280px] lg:border-r lg:border-base-content/10 lg:pr-6" ref={listSearchRef}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h1 className="txt flex min-w-0 items-center gap-2 text-2xl font-black wrap-anywhere">
                        {t("planner.title")}
                        <span className="badge badge-ghost badge-sm">{userList.length}</span>
                    </h1>
                    <div className="flex flex-wrap items-center gap-1">
                    <button type="button" className="btn btn-ghost btn-sm" aria-pressed={selectionMode}
                        disabled={!selectionMode && !userList.some(canSelectList)}
                        onClick={() => {
                            setSelectionMode(!selectionMode);
                            setSelectedListIds(new Set());
                        }}>
                        {t(selectionMode ? "planner.bulk.done" : "planner.bulk.select")}
                    </button>
                    <button
                        type="button"
                        onClick={() => setshowListResearch(!showListResearch)}
                        className={`btn btn-ghost btn-sm btn-square ${filtersActive ? "text-primary" : ""}`}
                        title={t("planner.searchLists")}
                        aria-label={t("planner.searchLists")}
                        aria-expanded={showListResearch}
                    >
                        <Search size={18} />
                    </button>
                    </div>
                </div>

                {selectionMode && (
                    <PlannerBulkActions lists={selectedLists} onCompleted={completeBulkAction} />
                )}

                {showListResearch && (
                    <div className="flex flex-col gap-2 rounded-xl bg-base-200 p-3">
                        <label className="input input-sm input-bordered flex w-full items-center gap-2">
                            <Search size={14} className="opacity-50" aria-hidden="true" />
                            <input
                                type="search"
                                className="grow"
                                placeholder={t("planner.search")}
                                aria-label={t("planner.searchLists")}
                                value={searchListInput}
                                onChange={e => { setSearchListInput(e.target.value); setCurrentPage(1); }}
                                autoFocus
                            />
                        </label>
                        <div className="flex items-center justify-between gap-2">
                            <div className="join">
                                {listTypes.map(type => (
                                    <button
                                        key={type.id}
                                        type="button"
                                        onClick={() => toggleFilterType(type.id)}
                                        className={`btn btn-xs join-item ${filterType === type.id ? "btn-primary" : "btn-ghost"}`}
                                        title={type.label}
                                        aria-label={type.label}
                                        aria-pressed={filterType === type.id}
                                    >
                                        <type.Icon size={14} />
                                    </button>
                                ))}
                            </div>
                            <div className="join">
                                <button type="button" onClick={() => toggleSort("AZ")} className={`btn btn-xs join-item ${sortType === "AZ" ? "btn-primary" : "btn-ghost"}`} title={t("planner.sortAZ")} aria-label={t("planner.sortAZ")} aria-pressed={sortType === "AZ"}>
                                    <ArrowDownAZ size={14} />
                                </button>
                                <button type="button" onClick={() => toggleSort("ZA")} className={`btn btn-xs join-item ${sortType === "ZA" ? "btn-primary" : "btn-ghost"}`} title={t("planner.sortZA")} aria-label={t("planner.sortZA")} aria-pressed={sortType === "ZA"}>
                                    <ArrowUpZA size={14} />
                                </button>
                            </div>
                            <button type="button" onClick={removeFilter} disabled={!filtersActive} className="btn btn-ghost btn-xs" title={t("planner.resetFilters")} aria-label={t("planner.resetFilters")}>
                                <FilterX size={14} />
                            </button>
                        </div>
                    </div>
                )}

                <nav className="flex max-h-[50vh] flex-col gap-1 overflow-y-auto lg:max-h-[calc(100dvh-18rem)]" aria-label={t("planner.title")}>
                    {displayedLists.length === 0 ? (
                        <p className="px-2 py-6 text-center text-sm text-base-content/50">
                            {userList.length === 0 ? t("planner.noLists") : t("planner.noMatch")}
                        </p>
                    ) : displayedLists.map(list => {
                        const type = typeOf(list.type);
                        const isOpen = list.id === activeList.id;
                        const selected = selectedListIds.has(list.id) && canSelectList(list);
                        const rowContent = (
                            <>
                                <span className={`shrink-0 rounded-lg p-2 ${type?.bg ?? "bg-base-200"} ${type?.color ?? ""}`}>
                                    {type ? <type.Icon size={18} /> : <ListChecks size={18} />}
                                </span>
                                <span className="flex min-w-0 flex-1 flex-col">
                                    <span className="text-sm font-semibold wrap-anywhere">{list.title}</span>
                                    <span className="text-xs wrap-anywhere text-base-content/60">
                                        {type?.label ?? list.type} · {t("planner.landing.tasks", { count: list.fullTasks.length })}
                                    </span>
                                </span>
                            </>
                        );
                        const rowClass = "flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors";
                        if (selectionMode) return (
                            <label key={list.id} className={`${rowClass} ${selected ? "bg-primary/10" : "hover:bg-base-200"} has-disabled:opacity-50`}>
                                <input type="checkbox" className="checkbox checkbox-primary checkbox-sm shrink-0"
                                    aria-label={list.title} checked={selected} disabled={!canSelectList(list)}
                                    onChange={() => toggleSelection(list.id)} />
                                {rowContent}
                            </label>
                        );
                        return (
                            <button
                                key={list.id}
                                type="button"
                                onClick={() => openList(list)}
                                aria-current={isOpen ? "page" : undefined}
                                className={`${rowClass} ${isOpen ? "bg-primary/10 ring-1 ring-primary/30" : "hover:bg-base-200"}`}
                            >
                                {rowContent}
                            </button>
                        );
                    })}
                </nav>

                {totalPages > 1 && (
                    <div className="flex items-center justify-center gap-2">
                        <button
                            type="button"
                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                            disabled={currentPage === 1}
                            className="btn btn-ghost btn-sm btn-square"
                            aria-label={t("planner.previousPage")}
                            title={t("planner.previousPage")}
                        >
                            <ChevronLeft size={18} />
                        </button>
                        <span className="text-sm font-medium tabular-nums">{currentPage} / {totalPages}</span>
                        <button
                            type="button"
                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                            disabled={currentPage === totalPages}
                            className="btn btn-ghost btn-sm btn-square"
                            aria-label={t("planner.nextPage")}
                            title={t("planner.nextPage")}
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>
                )}
            </aside>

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
                                            <span className={`rounded-lg p-2 ${type.bg} ${type.color}`}><type.Icon size={20} /></span>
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
                                                        {type ? <type.Icon size={20} /> : <ListChecks size={20} />}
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
                        <div className="flex items-center gap-3 border-b border-base-content/10 pb-3">
                            {(() => {
                                const type = typeOf(activeList.type);
                                return (
                                    <span className={`shrink-0 rounded-lg p-2 ${type?.bg ?? "bg-base-200"} ${type?.color ?? ""}`} title={type?.label}>
                                        {type ? <type.Icon size={22} /> : <ListChecks size={22} />}
                                    </span>
                                );
                            })()}
                            {isEditingTitle ? (
                                <input
                                    id="planner-list-title" name="listTitle"
                                    type="text"
                                    value={newTitle}
                                    onChange={(e) => setNewTitle(e.target.value)}
                                    onBlur={() => setIsEditingTitle(false)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            if (newTitle.trim() === activeList.title)
                                                setIsEditingTitle(false);
                                            else if (isValidTitle(newTitle))
                                                updateListTitle(newTitle.trim());
                                        }
                                        if (e.key === "Escape")
                                            setIsEditingTitle(false);
                                    }}
                                    maxLength={TITLE_MAX_LENGTH}
                                    aria-label={t("planner.renameList")}
                                    aria-invalid={listTitleTooShort}
                                    title={listTitleTooShort ? t("planner.errors.titleLength") : undefined}
                                    autoFocus
                                    className={`input input-bordered min-w-0 flex-1 text-xl font-bold ${listTitleTooShort ? "input-error" : ""}`}
                                />
                            ) : (
                                <h2 className="min-w-0 flex-1">
                                    <button
                                        type="button"
                                        onClick={() => { if (canEdit) setIsEditingTitle(true); }}
                                        className={`txt block max-w-full text-left wrap-anywhere text-2xl font-bold sm:text-3xl ${canEdit ? "hover:text-primary" : "cursor-default"}`}
                                        title={canEdit ? t("planner.renameList") : undefined}
                                    >
                                        {activeList.title}
                                    </button>
                                </h2>
                            )}

                            <div className="relative flex shrink-0 items-center gap-1" ref={listMenuRef}>
                                <button
                                    type="button"
                                    className="btn btn-ghost btn-sm btn-square"
                                    onClick={toggleListMenu}
                                    title={t("planner.listMenu")}
                                    aria-label={t("planner.listMenu")}
                                    aria-expanded={showListMenu}
                                >
                                    <EllipsisVertical size={20} />
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-ghost btn-sm btn-square"
                                    onClick={closeList}
                                    title={t("planner.closeList")}
                                    aria-label={t("planner.closeList")}
                                >
                                    <X size={20} />
                                </button>

                                {showListMenu && (
                                    <ul className="menu absolute right-0 top-full z-50 mt-2 w-52 rounded-box border border-base-content/10 bg-base-100 p-2 shadow-lg">
                                        {canEdit && (
                                            <>
                                                <li><button type="button" onClick={openTaskInput}><Plus size={16} />{t("planner.addTask")}</button></li>
                                                <li><button type="button" onClick={renameList}><Pencil size={16} />{t("planner.renameList")}</button></li>
                                            </>
                                        )}
                                        <li><button type="button" onClick={openListPermissions}><Users size={16} />{t("planner.infos")}</button></li>
                                        {canEdit && (
                                            <li><button type="button" className="text-error" onClick={deleteList}><Trash2 size={16} />{t("planner.deleteList")}</button></li>
                                        )}
                                    </ul>
                                )}
                            </div>
                        </div>

                        <ListViewers viewers={viewers} currentUserId={ currentUserId} />

                        {canEdit && (
                            <div ref={taskInputRef}>
                                {showTaskInput ? (
                                    <form
                                        className="flex w-full gap-2"
                                        onSubmit={(event) => { event.preventDefault(); submitNewTask(); }}
                                    >
                                        <input
                                            id="planner-task-title" name="taskTitle"
                                            type="text"
                                            className="input input-bordered min-w-0 flex-1"
                                            placeholder={t("planner.writeTasks")}
                                            aria-label={t("planner.writeTasks")}
                                            value={taskName}
                                            maxLength={TITLE_MAX_LENGTH}
                                            onChange={(event) => setTaskName(event.target.value)}
                                            onKeyDown={(event) => { if (event.key === "Escape") setShowTaskInput(false); }}
                                            aria-invalid={taskNameTooShort}
                                            title={taskNameTooShort ? t("planner.errors.titleLength") : undefined}
                                            autoFocus
                                        />
                                        <button type="submit" className="btn btn-primary" aria-label={t("planner.addTask")} disabled={!isValidTitle(taskName)}>
                                            <Plus size={18} />
                                            <span className="hidden sm:inline">{t("planner.addTask")}</span>
                                        </button>
                                    </form>
                                ) : (
                                    <button type="button" className="btn btn-ghost btn-sm gap-2 text-base-content/70" onClick={openTaskInput}>
                                        <Plus size={16} />
                                        {t("planner.addTask")}
                                    </button>
                                )}
                            </div>
                        )}
{activeList.type === "Weekly" ? (
    <WeeklyView
        tasks={activeList.fullTasks}
        onToggle={toggleTaskStatus}
        onDelete={deleteTask}
        onDated={(taskId, dueDate) =>
            updateOpenTasks(tasks => tasks.map(task =>
                task.id === taskId ? { ...task, dueDate } : task
            ))
        }
        onConflict={() => setReloadKey(key => key + 1)}
        onCreateTask={createWeeklyTask}
        onUpdateTask={updateWeeklyTask}
        canEdit={canEdit}
        onReordered={(reorderedTasks) => {
            const positions = new Map(reorderedTasks.map(task => [task.id, task.position]));
            updateOpenTasks(tasks => tasks.map(task =>
                positions.has(task.id) ? { ...task, position: positions.get(task.id)! } : task
            ));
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
) : openTasks.length === 0 ? (
    <p className="py-12 text-center text-base-content/50">
        {t("planner.emptyTasks")}
    </p>
) : (
    <div className="flex w-full min-w-0 flex-col gap-3">
        <div className="flex items-center gap-3 text-sm text-base-content/60">
            <progress className="progress progress-success w-full" value={doneCount} max={openTasks.length} />
            <span className="shrink-0 tabular-nums">{t("planner.progress", { done: doneCount, total: openTasks.length })}</span>
        </div>
        <ul className="flex max-h-[65vh] w-full flex-col gap-2 overflow-y-auto pr-1">
            {[...openTasks]
                .sort((a, b) => a.position - b.position)
                .map(task => (
                    <li
                        key={task.id}
                        draggable={canEdit && editingTaskId !== task.id}
                        onDragStart={() => handleDragStart(task.id)}
                        onDragOver={(e) => {
                            if (!canEdit)
                                return;
                            e.preventDefault();
                            setHoveredTaskId(task.id);
                        }}
                        onDragLeave={() => setHoveredTaskId(null)}
                        onDrop={() => handleDrop(task.id)}
                        onDragEnd={() => {
                            setDraggedTaskId(null);
                            setHoveredTaskId(null);
                        }}
                        className={`group flex min-w-0 items-center gap-3 rounded-lg border bg-base-100 p-3 shadow-sm transition-all ${
                            canEdit ? "cursor-grab" : ""
                        } ${
                            hoveredTaskId === task.id && draggedTaskId !== task.id
                                ? "border-green-500 bg-green-500/10"
                                : "border-base-content/10 hover:border-primary/40"
                        } ${draggedTaskId === task.id ? "opacity-40" : ""}`}
                    >
                        {canEdit && <GripVertical aria-hidden="true" size={16} className="shrink-0 text-base-content/30" />}

                        <button
                            type="button"
                            onClick={() => toggleTaskStatus(task.id)}
                            disabled={!canEdit}
                            aria-pressed={task.status}
                            aria-label={t("plannerPage.weekly.toggle", { title: task.title })}
                            className={`flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors disabled:cursor-default ${
                                task.status
                                    ? "border-green-500 bg-green-500 text-white"
                                    : "border-base-content/30 bg-base-100 hover:border-green-500"
                            }`}
                        >
                            {task.status && <span className="text-xs font-bold">✓</span>}
                        </button>

                        <div className="min-w-0 flex-1">
                            {editingTaskId === task.id ? (
                                <input
                                    type="text"
                                    value={newTitleTask}
                                    maxLength={TITLE_MAX_LENGTH}
                                    aria-invalid={!isValidTitleEdit(newTitleTask, task.title)}
                                    title={isValidTitleEdit(newTitleTask, task.title) ? undefined : t("planner.errors.titleLength")}
                                    className={`w-full min-w-0 border-0 border-b bg-transparent px-0 py-1 text-base font-semibold outline-none ${isValidTitleEdit(newTitleTask, task.title) ? "border-primary" : "border-error"}`}
                                    onChange={(event) => setNewTitleTask(event.target.value)}
                                    onKeyDown={(event) => {
                                        if (event.key === "Escape")
                                            setEditingTaskId(null);
                                        else
                                            void pressEnterTaskUpdate(event);
                                    }}
                                    aria-label={`${t("planner.update")}: ${task.title}`}
                                    autoFocus
                                />
                            ) : (
                                <span className={`txt block wrap-anywhere text-base font-semibold ${task.status ? "text-base-content/40 line-through" : ""}`}>
                                    {task.title}
                                </span>
                            )}
                        </div>

                        {canEdit && (
                            <div className="flex shrink-0 gap-1 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                                <button
                                    type="button"
                                    onClick={() => updateTask(task)}
                                    className="btn btn-ghost btn-sm btn-square"
                                    title={t("planner.update")}
                                    aria-label={`${t("planner.update")}: ${task.title}`}
                                >
                                    <Pencil size={16} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => deleteTask(task.id)}
                                    className="btn btn-ghost btn-sm btn-square text-error"
                                    title={t("planner.delete")}
                                    aria-label={`${t("planner.delete")}: ${task.title}`}
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        )}
                    </li>
                ))}
        </ul>
    </div>
)}

{showTaskDetails && selectedTask && (
    <TaskDetails
        task={selectedTask}
        authorizedUsers={taskAuthorizedUsers}
        canEdit={canEdit}
        originalTitle={selectedTaskOriginalTitle}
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
            canEdit={canManagePermissions}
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

            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">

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
