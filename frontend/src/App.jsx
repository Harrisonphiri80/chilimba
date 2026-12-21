import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Welcome from './pages/Welcome.jsx';
import Groups from './pages/Groups.jsx';
import CreateGroup from './pages/CreateGroup.jsx';
import GroupDetails from './pages/GroupDetails.jsx';
import Members from './pages/Members.jsx';
import Ledger from './pages/Ledger.jsx';
import Account from './pages/Account.jsx';
import Payment from './pages/Payment.jsx';
import Calculator from './pages/Calculator.jsx';
import Settings from './pages/Settings.jsx';
import NotFound from './pages/NotFound.jsx';
import Home from './pages/Home.jsx';

const guard = (el) => <ProtectedRoute>{el}</ProtectedRoute>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/calculator" element={<Calculator />} />
        <Route path="/groups" element={guard(<Groups />)} />
        <Route path="/groups/new" element={guard(<CreateGroup />)} />
        <Route path="/groups/:groupId" element={guard(<GroupDetails />)} />
        <Route path="/groups/:groupId/members" element={guard(<Members />)} />
        <Route path="/groups/:groupId/ledger" element={guard(<Ledger />)} />
        <Route path="/groups/:groupId/account" element={guard(<Account />)} />
        <Route path="/groups/:groupId/cycles/:cycleId/payment" element={guard(<Payment />)} />
        <Route path="/settings" element={guard(<Settings />)} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
