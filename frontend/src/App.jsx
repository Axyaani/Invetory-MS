// src/App.jsx
import { Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";

/* Auth */
import Login from "./pages/Login.jsx";
import Protected from "./components/Protected.jsx";
import Shell from "./components/Shell.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import RequireAdmin from "./components/RequireAdmin.jsx";

/* Products */
import Products from "./pages/Products.jsx";
import ProductNew from "./pages/ProductNew.jsx";
import ProductEdit from "./pages/ProductEdit.jsx";

/* Suppliers */
import Suppliers from "./pages/Suppliers.jsx";
import SupplierNew from "./pages/SupplierNew.jsx";
import SupplierEdit from "./pages/SupplierEdit.jsx";

/* Purchases */
import Purchases from "./pages/Purchases.jsx";
import PurchaseNew from "./pages/PurchaseNew.jsx";
import PurchaseEdit from "./pages/PurchaseEdit.jsx";
import PurchaseView from "./pages/PurchaseView.jsx";

/* Customers */
import Customers from "./pages/Customers.jsx";
import CustomerNew from "./pages/CustomerNew.jsx";
import CustomerEdit from "./pages/CustomerEdit.jsx";

/* Sales */
import Sales from "./pages/Sales.jsx";
import SaleNew from "./pages/SaleNew.jsx";
import SaleView from "./pages/SaleView.jsx";

/* Payments */
import Payments from "./pages/Payments.jsx";
import PaymentNew from "./pages/PaymentNew.jsx";

/* Reports */
import Reports from "./pages/Reports.jsx";

/* Users (admin) */
import Users from "./pages/Users.jsx";
import UserNew from "./pages/UserNew.jsx";
import UserEdit from "./pages/UserEdit.jsx";

export default function App() {
  return (
    <>
      <Toaster position="top-center" />

      <Routes>
        {/* Public */}
        <Route path="/login" element={<Login />} />

        {/* Protected area */}
        <Route element={<Protected />}>
          <Route element={<Shell />}>
            {/* Visible to all logged-in users */}
            <Route path="/dashboard" element={<Dashboard />} />

            <Route path="/customers" element={<Customers />} />
            <Route path="/customers/new" element={<CustomerNew />} />
            <Route path="/customers/:id/edit" element={<CustomerEdit />} />

            <Route path="/sales" element={<Sales />} />
            <Route path="/sales/new" element={<SaleNew />} />
            <Route path="/sales/:id" element={<SaleView />} />

            {/* Admin-only */}
            <Route element={<RequireAdmin />}>
              {/* Products */}
              <Route path="/products" element={<Products />} />
              <Route path="/products/new" element={<ProductNew />} />
              <Route path="/products/:id/edit" element={<ProductEdit />} />

              {/* Suppliers */}
              <Route path="/suppliers" element={<Suppliers />} />
              <Route path="/suppliers/new" element={<SupplierNew />} />
              <Route path="/suppliers/:id/edit" element={<SupplierEdit />} />

              {/* Purchases */}
              <Route path="/purchases" element={<Purchases />} />
              <Route path="/purchases/new" element={<PurchaseNew />} />
              <Route path="/purchases/:id" element={<PurchaseView />} />
              <Route path="/purchases/:id/edit" element={<PurchaseEdit />} />

              {/* Payments */}
              <Route path="/payments" element={<Payments />} />
              <Route path="/payments/new" element={<PaymentNew />} />

              {/* Reports */}
              <Route path="/reports" element={<Reports />} />

              {/* Users */}
              <Route path="/users" element={<Users />} />
              <Route path="/users/new" element={<UserNew />} />
              <Route path="/users/:id/edit" element={<UserEdit />} />
            </Route>

            {/* Default inside shell */}
            <Route index element={<Navigate to="/dashboard" />} />
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/dashboard" />} />
      </Routes>
    </>
  );
}
