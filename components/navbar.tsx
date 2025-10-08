// "use client"

// import { useEffect, useState } from "react"
// import { getAuth } from "@/lib/auth"
// import { User } from "lucide-react"

// export function Navbar() {
//   const [userName, setUserName] = useState<string>("")

//   useEffect(() => {
//     const auth = getAuth()
//     if (auth) {
//       setUserName(auth.asegurado.nombreCompleto)
//     }
//   }, [])

//   return (
//     <nav className="border-b border-border bg-card">
//       <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
//         <div className="flex h-20 items-center justify-between">
//           <div className="flex items-center gap-3">
//             <div className="flex h-20 w-50 items-center justify-center rounded-lg bg-[var(--color-white)] overflow-hidden">
//               <img
//                 src="data:image/png;base64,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"
//                 alt="Logo"
                
//               />
//             </div>
//             {/* <span className="text-xl font-semibold text-[var(--color-z-blue)]">Seguros Colectivos</span> */}
//           </div>
//           {userName && (
//             <div className="flex items-center gap-2 text-sm text-[var(--color-z-blue)]">
//               <User className="h-4 w-4" />
//               <span>
//                 Hola! <span className="font-medium text-[var(--color-z-blue)]">{userName}</span>
//               </span>
//             </div>
//           )}
//         </div>
//       </div>
//     </nav>
//   )
// }
"use client"

import { useEffect, useState } from "react"
import { getAuth } from "@/lib/auth"
import { User, LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"

interface NavbarProps {
  onLogoutClick?: () => void
}

export function Navbar({ onLogoutClick }: NavbarProps = {}) {
  const [userName, setUserName] = useState<string>("")

  useEffect(() => {
    const auth = getAuth()
    if (auth) {
      setUserName(auth.asegurado.nombreCompleto)
    }
  }, [])

    return (
    <nav className="border-b border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-20 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-20 w-50 items-center justify-center rounded-lg bg-[var(--color-white)] overflow-hidden">
              <img
                src="data:image/png;base64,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"
                alt="Logo"
                
              />
            </div>
            {/* <span className="hidden sm:block text-xl font-semibold text-[var(--color-z-blue)]">Seguros Colectivos</span> */}
          </div>

          <div className="flex items-center gap-2">
            {userName && (
              <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground mr-2">
                <User className="h-4 w-4" />
                <span>
                  Hola! <span className="font-medium text-foreground">{userName}</span>
                </span>
              </div>
            )}

            {onLogoutClick && (
              <Button
                onClick={onLogoutClick}
                size="sm"
                variant="ghost"
                className="gap-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Salir</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </nav>
  )
}
