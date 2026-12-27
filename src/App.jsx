import { RouterProvider, createBrowserRouter } from "react-router-dom";
import "./App.css";
import CodeEditor from "./components/CodeEditor";

const router = createBrowserRouter([
 
  {
    path: "/",
    element: <CodeEditor />,
  },
]);

function App() {
  return (
    <>
     
      <RouterProvider router={router} />

    </>
  );
}

export default App;
