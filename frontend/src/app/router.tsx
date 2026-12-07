import LoginScreen from "@fe/modules/auth/screens/LoginScreen";
import SignUpScreen from "@fe/modules/auth/screens/SignUpScreen";
import { CollectionScreen } from "@fe/modules/collection/CollectionScreen";
import { ProfileScreen } from "@fe/modules/profile/ProfileScreen";
import { createBrowserRouter, Outlet } from "react-router-dom";
import { MainLayout } from "@fe/components/layouts/MainLayout";
import { CollectionProvider } from "@fe/modules/collection/context/CollectionProvider";
import { ProtectedRoute } from "@fe/app/ProtectedRoute";
import { PublicRoute } from "@fe/app/PublicRoute";
import { RootErrorBoundary } from "@fe/app/RootErrorBoundary";
import { PageTitle } from "@fe/components/common/PageTitle";

export const router = createBrowserRouter([
  {
    element: (
      <>
        <PageTitle />
        <Outlet />
      </>
    ),
    errorElement: <RootErrorBoundary />,
    children: [
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: (
              <CollectionProvider>
                <MainLayout />
              </CollectionProvider>
            ),
            children: [
              { path: "/", element: <CollectionScreen />, handle: { title: "My Saved Products" } },
              { path: "/profile", element: <ProfileScreen />, handle: { title: "Profile Settings" } },
            ],
          },
        ],
      },
      {
        element: <PublicRoute />,
        children: [
          { path: "/login", element: <LoginScreen />, handle: { title: "Login" } },
          { path: "/signup", element: <SignUpScreen />, handle: { title: "Sign Up" } },
        ],
      },
    ],
  },
]);
