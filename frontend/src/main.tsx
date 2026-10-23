import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import './index.css'
import './i18n/config'
// import App from './App.tsx'
import { router } from './router/router.tsx'
import { CookiesProvider } from 'react-cookie';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
      <CookiesProvider>
          <RouterProvider router={router}/>
      </CookiesProvider>
      {/* <App /> */}
  </StrictMode>,
)
