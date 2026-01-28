"use client";
// import { setRequestMeta } from "next/dist/server/request-meta";
import { ReactNode, createContext, useContext, useState, useCallback} from "react";


type DashboardContextType = {
  isBuyModalOpen: boolean;
  setIsBuyModalOpen: (visible: boolean) => void;

  isSellModalOpen: boolean;
  setIsSellModalOpen: (visible: boolean) => void;

  isRenameModalOpen: boolean;
  setIsRenameModalOpen: (visible: boolean) => void;

  isDeleteModalOpen: boolean;
  setIsDeleteModalOpen: (visible: boolean) => void;
};

const DashboardContext = createContext<DashboardContextType | undefined>(undefined);

export default function DashboardProvider({children}: {children: ReactNode}): ReactNode {
  const [isBuyModalOpen, setBuyModal] = useState<boolean>(false);
  const [isSellModalOpen, setSellModal] = useState<boolean>(false);
  const [isRenameModalOpen, setRenameModal] = useState<boolean>(false);
  const [isDeleteModalOpen, setDeleteModal] = useState<boolean>(false);

  const setIsBuyModalOpen = useCallback((visible: boolean) => {
    //alert("Update buyDialog event received!");
    setRenameModal(false);
    setSellModal(false);
    setBuyModal(visible);
  }, []); 

  const setIsSellModalOpen = useCallback((visible: boolean) => {
    //alert("Update sellDialog event received!");
    setRenameModal(false);
    setBuyModal(false);
    setSellModal(visible);

  }, []); 

  const setIsRenameModalOpen = useCallback((visible: boolean) => {
    //alert("Update renameDialog event received!");
    setBuyModal(false);
    setSellModal(false);
    setRenameModal(visible);
  }, []);

  const setIsDeleteModalOpen = useCallback((visible: boolean) => {
    //alert("Update deleteDialog event received!");
    setBuyModal(false);
    setSellModal(false);
    setRenameModal(false);
    setDeleteModal(visible);
  }, []);

  return (
    <DashboardContext.Provider 
    value={{  
        isBuyModalOpen, 
        isSellModalOpen,
        isRenameModalOpen,
        isDeleteModalOpen,
        setIsBuyModalOpen,
        setIsSellModalOpen, 
        setIsRenameModalOpen,
        setIsDeleteModalOpen
        }}>
      {children}
    </DashboardContext.Provider>
  );
};

// Use dashboard hook.
export function useDashboard(): DashboardContextType {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error("useDashboard must be used inside a DashboardProvider");
  return ctx;
};
