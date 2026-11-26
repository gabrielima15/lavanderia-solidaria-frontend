// import { Outlet } from 'react-router-dom';
// import SiteHeader from './SiteHeader';
// import SiteFooter from './SiteFooter';
// import './Layout.css';

// export default function MainLayout() {
//   return (
//     <div className="site-shell" id="inicio">
//       <SiteHeader />
//       <main>
//         <Outlet />
//       </main>
//       <SiteFooter />
//     </div>
//   );
// }


import { Outlet, useNavigate } from 'react-router-dom';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';

export default function MainLayout() {
  const navigate = useNavigate();

  return (
    <>
      <SiteHeader onOpenAgendamento={() => navigate('/agendar')} />

      <main>
        <Outlet />
      </main>

      <SiteFooter />
    </>
  );
}