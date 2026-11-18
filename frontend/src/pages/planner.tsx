import { useState } from "react"
import { useRef, useEffect } from "react";
import Conf from '../config'
import { authenticatedFetch } from "../utils/authenticatedFetch";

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
    title: "Empty List of Tasks.",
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
    const [activeList, setActiveList] = useState<listResponse | null >(null)
    const [listName, setName]= useState("");
    // const [userList, setList]= useState<listResponse[]>([guardPage]);
    const [userList, setList] = useState<listResponse[]>([]);
    const titleRef = useRef<HTMLInputElement>(null);

    function handleInputChange(event: React.ChangeEvent<HTMLInputElement>){
        setName(event.target.value)
    }

    function openMenu()
    {
        setShowNewList(current => !current)
    }

    function openList(list: listResponse)
    {
        setActiveList(list);
    }

    function addTaskButton()
    {
        createList();
        setTaskName("");
        setShowTaskInput(current => !current)
    }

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
    
    async function createList() {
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
                body: JSON.stringify({title: listName.trim()})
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

const pressEnter = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
            event.preventDefault();
            createList();
        }
    };

const pressEnterTask = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
        event.preventDefault();
        // console.log("Nouvelle tâche :", taskName);
        createTask();
        setTaskName("");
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
            ...prev,
            fullTasks: prev.fullTasks.map(task =>
                task.id === taskId
                    ? { ...task, status: !task.status }
                    : task
            )
        };
    });
        
    } catch (error) {
        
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

// function handleTaskChange(listIndex: number,taskIndex: number,value: string) {
//     const newLists = [...userList];
//     (newLists[listIndex].fullTasks[taskIndex]).title = value;
//     setList(newLists);
// }

// function completTask(listIndex: number, taskIndex: number) {
//     const newLists = [...userList];
//     const task = newLists[listIndex].fullTasks[taskIndex];

//     task.status = !task.status;
//     setList(newLists);
// }

    return(
    <div className="planner-page">
        <header className="navbar bg-base-200 px-4 sm:px-8 shadow-sm flex flex-col items-start gap-4 py-6">
        <div className="flex flex-row items-center gap-4 w-full">
            <h1 className=" txt text-3xl font-extrabold whitespace-nowrap">Planner Lists:</h1>
            <div className="flex flex-row items-center gap-5">
                <button
                    className="btn btn-primary"
                    onClick={openMenu}
                >
                    + New
                </button>

                <button
                    className="btn btn-outline"
                    // onClick={}
                    // disabled={listName.length === 0}
                    >
                    Import
                </button>

                <button
                    className="btn btn-neutral"
                    // onClick={}
                    // disabled={listName.length === 0}
                    >
                    Share
                </button> 
            </div>
        </div>

            {showNewList && (
        <div className="flex flex-row items-center gap-3 ml-[200px]">
            <input ref={titleRef} type="texte" placeholder="New_list_name" value={listName} onChange={handleInputChange} onKeyDown={pressEnter}/>
            <button className="addList" onClick={createList}>Save</button>
        </div>)}
        </header>

    <div className="flex flex-row gap-8 ml-[80px]">
        <div className="flex flex-col gap-4 p-4 pr-6 items-start border-r-2 border-gray-400 h-[500px] w-[250px] overflow-y-auto">
            {userList.length === 1? <h2 className="text-xl">{userList[0].title}</h2>
            : userList.slice(1).map(list => 
            (<button  key={list.id} type="button"  onClick={() => openList(list)} 
            className="text-2xl hover:underline cursor-pointer">
                {list.title}</button>))}       
        </div>

        <div className="flex flex-col gap-4 p-4 flex-1">
        {activeList && (
            <>
            <div className="flex items-center justify-center gap-6 mb-6">
                <h2 className=" txt text-3xl font-bold underline underline-offset-8">
                    {activeList.title}
                </h2>

                <button className="btn btn-primary" onClick={addTaskButton}>
                    Add Task
                </button>
            </div>
                {showTaskInput && (
                <input
                    type="text" className="input input-bordered w-4/5" placeholder="Write tasks" value={taskName}
                    onChange={(event) => setTaskName(event.target.value)} onKeyDown={pressEnterTask}
                    autoFocus
                />
            )}
                {activeList.fullTasks.length === 0 ? (
                    <p className="text-xl text-gray-500 text-center">
                        Empty tasks list
                    </p>
                ) : ( 
                    <div className="flex flex-col gap-3 w-full min-w-0">
                    {activeList.fullTasks.map(task => (
                        <div key={task.id} className="flex items-center justify-between gap-4 p-3 border rounded-lg w-4/5 min-w-0">
                            <div className="flex-1 min-w-0">
                                <h3 className="txt text-base sm:text-xl font-semibold break-words">
                                {task.title}
                                </h3>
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
                    ))}
                    </div>
                )}
            </>
        )}
        </div>
    </div>
</div>);
} 
export default Planner
