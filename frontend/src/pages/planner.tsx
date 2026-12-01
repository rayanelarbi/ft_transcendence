import { useState } from "react"
import { useRef, useEffect } from "react";
import Conf from '../config'
import { authenticatedFetch } from "../utils/authenticatedFetch";
import { Search, ArrowDownAZ, ArrowUpZA } from "lucide-react";

// import LanguageSwitcher from '../components/LanguageSwitcher'

type Task = {
    id: number
    plannerId: number
    title: string
    desc: string
    status: boolean
}

type listResponse ={
  id: number,
  title: string,
  ownerId: number,
  owner: string, 
  private: boolean,
  tasks: number[],
  fullTasks: Task[]
}

const guardPage: listResponse={
    id: -1,
    title: "",
    tasks: [],
    fullTasks: [],
    owner: "",
    ownerId: -1,
    private: true,
}

function Planner() {
    const [showNewList, setShowNewList] = useState(false)
    const [showTaskInput, setShowTaskInput] = useState(false);
    const [taskName, setTaskName] = useState("");
    const [activeList, setActiveList] = useState<listResponse>(guardPage)
    const [listName, setName]= useState("");
    const [userList, setList] = useState<listResponse[]>([]);
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    // const [isEditingTask, setIsEditingTask] = useState(false);
    const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
    const [newTitle, setNewTitle] = useState(activeList.title);
    const [newTitleTask, setNewTitleTask] = useState("");
    const [showListMenu, setShowListMenu] = useState(false);
    const [showTypeOfList, setShowTypeOfList] = useState(false);
    const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
    const [hoveredTaskId, setHoveredTaskId] = useState<number | null>(null);
    const [showListResearch, setshowListResearch] = useState(false);
    const [searchListInput, setSearchListInput] = useState("");
    const [sortType, setSortType] = useState("NULL");
    const titleRef = useRef<HTMLInputElement>(null);
    const listMenuRef = useRef<HTMLDivElement>(null);
    const taskInputRef = useRef<HTMLDivElement>(null);
    const listSearchRef = useRef<HTMLDivElement>(null);
    const typeOfListRef = useRef<HTMLDivElement>(null);


    const toggleListMenu = () => {setShowListMenu(!showListMenu)};
    

    function handleInputChange(event: React.ChangeEvent<HTMLInputElement>){
        setName(event.target.value)
    }

    function handleDragStart(taskId: number) {
        setDraggedTaskId(taskId);
    }

    function openMenu()
    {
        // console.log(showTaskInput)
        // setShowTaskInput(showTaskInput);
        // setShowNewList(current => !current)
        setShowTypeOfList(!showTypeOfList);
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
            console.log("succes changing title");
            const updatedTitle = await response.json()
            console.log(updatedTitle);

            const index = userList.findIndex(list => list.id === updatedTitle.id);
            if (index !== -1) {
                const newLists = [...userList];
                newLists[index].title = updatedTitle.title;
                setList(newLists);
                setActiveList(newLists[index]);
            }
            setIsEditingTitle(false);
            console.log("finishjed changing title");
        } catch (error) {
            console.log(error)
        }
    }

    async function deleteList()
    {
        setShowListMenu(false)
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

            if(!response.ok)
                throw new Error("Could not delete list.")

            console.log("list id have been deleted:",activeId)
            const updatedList = userList.filter(item => item.id !== activeId);
            setActiveList(guardPage)
            setList(updatedList)
        }
        catch(error)
        {
            console.log(error)
        }
    }

    async function deleteTask(taskId: number)
    {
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
        catch(error)
        {
            console.log(error)
        }
    }

    async function updateTask(task: Task )
    {
        setNewTitleTask(task.title);
        if(!editingTaskId)
            setEditingTaskId(task.id);
        else
            setEditingTaskId(null);

        try {
            const response= await authenticatedFetch(`${Conf.BACKEND_URL}/planner/updateTaskTitle`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({id: task.id, newTitle: task.title})
            });

            if(!response.ok)
                throw new Error("Error: Couldn't update task title.\n");

            const updatedTask = await response.json()
            setActiveList(prev => ({...prev, fullTasks: prev.fullTasks.map(t =>
                t.id === updatedTask.id ? updatedTask : t)}));
            
            setList(prev =>prev.map(list =>list.id === activeList.id? {
                ...list,fullTasks: list.fullTasks.map(t =>
                            t.id === updatedTask.id ? updatedTask : t)
                    }: list)
            );
        }
        catch(error)
        { console.error(error);}
    }

    function addTaskButton()
    {
        createTask()
        setTaskName("");
        setShowTaskInput(current => !current)
        setShowListMenu(false)
    }

    useEffect(() => {
        let handleClickOutside = (event: MouseEvent) => {
        if ( listMenuRef.current && !listMenuRef.current.contains(event.target as Node))
            {setShowListMenu(false);}
        if (taskInputRef.current && !taskInputRef.current.contains(event.target as Node))
            {setShowTaskInput(false);}
        if (listSearchRef.current && !listSearchRef.current.contains(event.target as Node))
            {setshowListResearch(false);}
        if (typeOfListRef.current && !typeOfListRef.current.contains(event.target as Node))
            {setShowTypeOfList(false);}
          };

        document.addEventListener("mousedown", handleClickOutside);
        return () => {document.removeEventListener("mousedown", handleClickOutside);};
    }, []);

    useEffect(() => {
        getSessionDisplay();
    }, []);

    useEffect(() => {
        if (showNewList)
            titleRef.current?.focus();
        }, [showNewList]);
    
    async function getSessionDisplay()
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

            let session= await response.json();
            if(!session)
                session = guardPage;
            setList(session)
            return session;
        }
        catch (error) {
            console.error("Erreur :", error);
        }
    }
    

    function handleDrop(targetTaskId: number) {
        if (draggedTaskId === null || draggedTaskId === targetTaskId)
            return;

        setActiveList(prev => {
            const tasks = [...prev.fullTasks];
            const fromIndex = tasks.findIndex(t => t.id === draggedTaskId);
            const toIndex = tasks.findIndex(t => t.id === targetTaskId);

            if (fromIndex === -1 || toIndex === -1) return prev;

            const [movedTask] = tasks.splice(fromIndex, 1);
            tasks.splice(toIndex, 0, movedTask);

            return { ...prev, fullTasks: tasks };
        });

        setDraggedTaskId(null);
        setHoveredTaskId(null);
    }

    async function createList(typeOfList: string) {
        if (!listName.trim())
            return;

        try {
            const response = await authenticatedFetch(`${Conf.BACKEND_URL}/planner/createList`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({title: listName.trim(), typeOfList:typeOfList})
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
            return userList

        } catch (error) {
            console.error("Erreur :", error);
        }
}

const saveListbutton = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
            createList("//TMP");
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

const pressEnterTaskUpdate = async (event: React.KeyboardEvent<HTMLInputElement>) => {
   if (event.key === "Enter") {
    const task = activeList.fullTasks.find(t => t.id === editingTaskId);
    if (!task)
        return;
    await updateTask({...task,title: newTitleTask});
    setEditingTaskId(null);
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

        const updatedTask = response.json()
        console.log(updatedTask)
        setActiveList(prev => {
        if (!prev) return prev;

        return {
            ...prev,fullTasks: prev.fullTasks.map(task =>
            task.id === taskId
            ? { ...task, status: !task.status } : task)
        };
    });
        
    } catch (error) {
        console.log(error)
    }
};

async function createTask() {
    if (!activeList || !taskName.trim())
        return;

    const newTask:Task ={
        id: Date.now(),
        plannerId: activeList.id,
        title: taskName,
        desc: "",
        status: false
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
        
    } catch (error) {
        console.error("Erreur :", error);
    }
     
}

const displayedLists = userList.filter(list =>
        list.title.toLowerCase().includes(searchListInput.toLowerCase())
    )
    .sort((a, b) => {
        if (sortType === "AZ")
            return a.title.localeCompare(b.title);

        if (sortType === "ZA")
            return b.title.localeCompare(a.title);

        if (sortType === "NULL")
            return 0;

        return 0;
    });
    return(
    <div className="planner-page min-h-screen flex flex-col">
        <header className="navbar px-4 sm:px-8 shadow-sm flex flex-row items-center justify-end gap-4 sm:gap-20 py-6">
        <div className="flex flex-row items-start gap-3 min-w-0">
            {showNewList && (
                <>
                <input ref={titleRef} className="w-48 text-left box-border" type="text" placeholder="New_list_name" value={listName} onChange={handleInputChange} onKeyDown={saveListbutton}/>
                <button className="addList" onClick={()=>createList("//TMP")}>Save</button>
                </>
        )}
        </div>
        <div className="flex flex-row items-center gap-5 shrink-0">
            <div className="relative" ref={typeOfListRef}>
                <div className="flex flex-row items-center justify-center gap-5" >
                    <button className="btn btn-primary" onClick={openMenu} > + New </button>
                    <button className="btn btn-outline"> Import </button>
                    <button className="btn btn-neutral"> Share </button> 
                </div>
                    {showTypeOfList && (
                    
                <div className="absolute top-full left-0 mt-2 flex flex-col bg-base-100 shadow-lg rounded-lg border p-2 z-50 min-w-[170px]">
                    <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors"> To-do List </button>
                    <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors"> Kanban </button>
                    <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors"> Weekly Planner </button>
                    <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors"> Monthly Planner </button>
                    <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors"> Personalized </button>
                </div>
            )}
            </div>
        </div>
        </header>

    <div className="flex flex-row gap-8 ml-[50px] w-full min-w-0">
        <div className="flex flex-col gap-3 pl-2 pr-4 py-4 items-start w-[250px] shrink-0" ref={listSearchRef}>
            <div className="flex flex-row items-center gap-2" >
                <h1 className=" txt text-3xl font-black whitespace-nowrap underline underline-offset-8">Planner Lists:</h1>
                <button type="button" onClick={() => setshowListResearch(!showListResearch)} className="p-2 rounded-lg hover:bg-gray-500/15 transition-colors" title="Search lists">
                <Search size={20} /> </button>
            </div>

  
        {/* {showListResearch && (
        <div className="flex items-center gap-1 w-full">
            <input type="text" placeholder="Search..." value={searchListInput} onChange={e => setSearchListInput(e.target.value)} 
                className="min-w-0 w-full p-2 text-sm rounded-lg border border-gray-400/40 bg-gray-500/10 outline-none focus:border-blue-500" />
            <button type="button" onClick={() => setSortType("AZ")} className={`p-2 rounded-lg transition-colors shrink-0 ${sortType === "AZ" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title="A to Z">
                    <ArrowDownAZ size={18} />
                </button>
            <button type="button" onClick={() => setSortType("ZA")} className={`p-2 rounded-lg transition-colors shrink-0 ${sortType === "ZA" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title="Z to A">
                    <ArrowUpZA size={18} />
                </button>
            <button type="button" onClick={() => setSortType("NULL")} className={`p-2 rounded-lg transition-colors shrink-0 ${sortType === "NULL" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title="X">
                    ∅
                </button>
        </div>
    )} */}
        
            <div className="flex flex-col gap-4 pl-2 pr-6 py-4 items-start border-r-2 border-gray-400 h-[500px] w-[250px] overflow-y-auto">
                 {showListResearch && (
                    <div className="flex items-center gap-1 w-full">
                        <input type="text" placeholder="Search..." value={searchListInput} onChange={e => setSearchListInput(e.target.value)} 
                            className="min-w-0 w-full p-2 text-sm rounded-lg border border-gray-400/40 bg-gray-500/10 outline-none focus:border-blue-500" />
                        <button type="button" onClick={() => setSortType("AZ")} className={`p-2 rounded-lg transition-colors shrink-0 ${sortType === "AZ" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title="A to Z">
                                <ArrowDownAZ size={18} />
                            </button>
                        <button type="button" onClick={() => setSortType("ZA")} className={`p-2 rounded-lg transition-colors shrink-0 ${sortType === "ZA" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title="Z to A">
                                <ArrowUpZA size={18} />
                            </button>
                        <button type="button" onClick={() => setSortType("NULL")} className={`p-2 rounded-lg transition-colors shrink-0 ${sortType === "NULL" ? "bg-blue-500/20 text-blue-500" : "hover:bg-gray-500/15"}`} title="X">
                                ∅
                            </button>
                    </div>
                )}
                {displayedLists.map(list =>list.id === -1 ? ( <p key={list.id} className="text-xl">{list.title}</p>) 
                :(<button  key={list.id} type="button"  onClick={() => openList(list)} 
                className="text-2xl hover:underline cursor-pointer">
                    {list.title}</button>)) }
            </div>
        </div>

        <div className="flex flex-col gap-4 p-4 flex-1">
        {activeList && (
            <>
           {activeList.title.trim().length > 0 && (
            <div className="flex items-center justify-center gap-4 mb-6">
                    {activeList.id !== -1 && isEditingTitle ? (<input type="text" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} onBlur={() => setIsEditingTitle(false)}
                        onKeyDown={(e) => { if (e.key === "Enter") {updateListTitle(newTitle);}
                        console.log("active list id: ", activeList.id)
                    }}
                    autoFocus className="text-3xl font-bold underline underline-offset-8"/>) : 
                    (
                    <button type="button" onClick={() => setIsEditingTitle(true)} className=" txt text-3xl font-bold underline underline-offset-8">
                        {activeList.title}
                    </button>
                    )}

                <div  className="relative" ref={listMenuRef}>
                    <button className="btn btn-primary text-2xl" onClick={toggleListMenu}> = </button>
                    {showListMenu && (
                    <div className="absolute left-full top-0 ml-3 flex flex-col bg-base-100 shadow-lg rounded-lg border p-2 z-50 min-w-[170px]">
                        <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={addTaskButton}> Add task </button>
                        <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={deleteList}> Delete list </button>
                        <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors" onClick={renameList}> Rename List </button>
                        <button className="btn btn-ghost justify-start hover:bg-[#42DE7B] hover:text-white transition-colors"> Invite </button>
                    </div>)}
                </div>
            </div>)}
            <div ref={taskInputRef}>
                {showTaskInput && (
                <>
                    <input
                        type="text" className="input input-bordered w-4/5" placeholder="Write tasks" value={taskName}
                        onChange={(event) => setTaskName(event.target.value)} onKeyDown={pressEnterTask}
                        autoFocus
                    /> 
                    <button className="btn btn-primary" onClick={addTaskButton}>
                        Add Task
                    </button>
                </>)}
            </div>

                {activeList.title.trim().length > 0 && activeList.fullTasks.length === 0 ? (
                    <p className="text-xl text-gray-500 text-center">
                        Empty tasks list
                    </p>
                ) : ( 
                    <div className="flex flex-col gap-3 w-full min-w-0 max-h-[500px] overflow-y-auto pr-3 items-center w-4/5">
                    {activeList.fullTasks.map(task => (
                     <div key={task.id} className="flex flex-row items-center gap-3 w-4/5 min-w-0">
                        <div key={task.id} draggable onDragStart={() => handleDragStart(task.id)} onDragOver={(e) => {e.preventDefault();setHoveredTaskId(task.id);}}
                            onDragLeave={() => setHoveredTaskId(null)} onDrop={() => handleDrop(task.id)} onDragEnd={() => {setDraggedTaskId(null);setHoveredTaskId(null);}}
                            className={`flex items-center justify-between gap-4 p-3 border rounded-lg w-4/5 min-w-0 shrink-0 cursor-grab transition-all duration-200
                                ${draggedTaskId === task.id ? "opacity-40" : "opacity-100"} ${hoveredTaskId === task.id && draggedTaskId !== task.id ? "border-green-500 bg-green-500/20 scale-[1.01]": ""}`}>
                            <div className="flex-1 min-w-0 ">
                                {editingTaskId === task.id ? (
                                    <input type="text" value={newTitleTask} className="w-full min-w-0 h-auto min-h-0 px-0 py-1 text-base sm:text-xl font-semibold leading-normal
                                        bg-transparent border-0 border-b border-blue-500 rounded-none outline-none focus:outline-none focus:border-blue-600"
                                        onChange={(event) => setNewTitleTask(event.target.value)} onKeyDown={pressEnterTaskUpdate} autoFocus
                                        /> 
                                    ):
                                    ( <h3 className={`txt text-base sm:text-xl font-semibold break-words ${task.status ? "line-through text-gray-400" : ""}`}>
                                            {task.title}
                                     </h3>)}
                                <p>{task.desc}</p>                              
                            </div>

                            <button type="button" onClick={() => toggleTaskStatus(task.id)} aria-label={task.status ? "true" : "false"}
                                aria-pressed={task.status}
                                className={`shrink-0 w-7 h-7 rounded-md border-2 flex items-center justify-center transition-all ${
                                task.status ? "bg-green-500 border-green-500 text-white" : "bg-white border-gray-400 hover:border-green-500"
                                }`}>
                            {task.status && (<span className="text-sm font-bold">✓</span>)}
                            </button>
                        </div>
                        <div className="text-xs">
                            <button type="button" draggable={false} onClick={() => deleteTask(task.id)} className="w-10 h-10 shrink-0 flex items-center justify-center rounded-lg text-red-500 hover:bg-red-500/20 transition-colors text-xl" title="Delete task">
                                🗑️
                            </button>
                            delete
                        </div>
                        <div className="text-xs">
                            <button type="button" draggable={false} onClick={() =>updateTask(task)}  className="w-10 h-10 shrink-0 flex items-center justify-center rounded-lg text-red-500 hover:bg-blue-500/20 transition-colors text-xl" title="Update task">
                                ✏️ 
                            </button>
                            update
                        </div>
                        </div>
                    ))}
                    </div>
                )}
            </>
        )}
        </div>
    </div>
    
    <footer className="w-full mt-auto py-6 px-8 border-t border-gray-700">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-sm text-gray-400">
                    © 2026 Peerly - All rights reserved
                </p>

                <div className="flex gap-5 text-sm">
                    <a href="#" className="hover:text-primary">Privacy</a>
                    <a href="#" className="hover:text-primary">Contact</a>
                    <a href="#" className="hover:text-primary">About</a>
                </div>
            </div>
    </footer>
    
</div>);
} 
export default Planner
