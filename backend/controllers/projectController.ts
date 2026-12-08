import asyncHandler from "express-async-handler";
import Project from "../models/projectModel";
import { v4 as uuidv4 } from "uuid";
import generateToken from "../utils/generateToken";
import fs from "fs";
import { IProject, IProjectFile } from "../../shared/types";
import slugify from "slugify";
import User from "../models/userModel";
import { readdirSync } from "node:fs";
import { runPyThroughHTML } from "./runPy";
import { ANON_USERNAME } from "../../shared/constants";

/**
 * If you're handling any request that involve getting the project name MAKE SURE you slugify it.
 * For example, trying to access MyFirstProject vs myfirstproject will not work. 
 * Slugifying it will make it so that it's not case sensitive.
 */
const slugifyProjectName = (unsluggedName: string): string => {
  return slugify(unsluggedName, {
    replacement: "-",
    lower: true,
    strict: true
  });
};

const findProject = async (projectName: string): Promise<IProject> => {
  let starterExists: boolean = false;
  try {
    let starters = readdirSync("./backend/starters");
    if (starters.includes(projectName)) {
      starterExists = true;
    }
  } catch (e) {
    throw new Error(e);
  }

  if (starterExists) {
    try {
      const fileNames: string[] = await fs.promises.readdir(
        `./backend/starters/${projectName}`
      );
      const projectFiles: IProjectFile[] = [];
      for (const fileName of fileNames) {
        const fileContent: string = await fs.promises.readFile(
          `./backend/starters/${projectName}/${fileName}`,
          "utf-8"
        );
        projectFiles.push({
          fileName: fileName,
          fileContent: fileContent
        });
      }

      const starterProject: IProject = {
        projectName: projectName,
        projectDescription: "Starter project",
        projectFiles: projectFiles,
        projectId: projectName,
        projectStatus: "frozen",
        projectOwnerId: "0",
        projectType: fileNames.includes("main.py") ? "python" : "html"
      };

      return starterProject;
    } catch (e) {
      throw new Error(
        `:( project with name ${projectName} could not be found in starter projects :(`
      );
    }
  } else {
    try {
      const existingProject: IProject = await Project.findOne({
        projectName: projectName
      });

      return existingProject;
    } catch (e) {
      throw new Error(
        `:( project with name ${projectName} could not be found in the database :(`
      );
    }
  }
};

const getUserId = (req, res) => {
  if (req.user) {
    return req.user._id;
  }

  let token = req.cookies.jwt;
  let userId;
  if (token) {
    try {
      const decoded = require("jsonwebtoken").verify(
        token,
        process.env.JWT_SECRET
      );
      userId = decoded.userId;
    } catch {
      userId = require("uuid").v4();
      generateToken(res, userId, true);
    }
  } else {
    userId = require("uuid").v4();
    generateToken(res, userId, true);
  }
  return userId;
};

// @desc    Create a new project
// @route   POST /api/projects/create
// @access  Public
const createProject = asyncHandler(async (req: any, res) => {
  const userId = getUserId(req, res);
  const { projectName, projectDescription, copyingProjectName, projectType } = req.body;
  const hyphenatedCopyingProjectName = copyingProjectName.trim().replaceAll(" ", "-");
  const slugifiedProjectName = slugifyProjectName(projectName);
  const foundProject: IProject = await findProject(slugifiedProjectName);
  
  if (foundProject) {
    res.status(400);
    throw new Error(
      `:( project with name ${slugifiedProjectName} already exists :(`
    );
  }

  let existingProject: IProject = await findProject(hyphenatedCopyingProjectName);

  const newProjectId: string = uuidv4();
  const starterProjectFiles: IProjectFile[] = [
    {
      fileName: projectType === "html" ? "index.html" : "main.py",
      fileContent: ""
    }
  ];


  const copyProjectFiles: IProjectFile[] | undefined =
    existingProject && existingProject.projectFiles;

  const projectToCreate: IProject = {
    projectName: slugifiedProjectName,
    projectFiles: copyProjectFiles || starterProjectFiles,
    projectId: newProjectId,
    projectOwnerId: userId,
    projectStatus: "public",
    projectDescription,
    projectType
  };

  try {
    await Project.create(projectToCreate);

    res.status(201).json({
      message: `Project "${slugifiedProjectName}" created!`,
      projectId: newProjectId,
      projectName: slugifiedProjectName,
      projectOwnerId: userId
    });
  } catch (error) {
    res.status(400);
    throw new Error(`Error creating project: ${error}`);
  }
});

const removeTrailingDigits = (text: string) => {
  return text.replace(/\d+$/, "");
};

const generateNewProjectName = async (
  projectName: string,
  count: number = 0
): Promise<string> => {
  let mult = 100;

  if (count > 10) {
    mult = 1000;
  }

  if (count > 20) {
    mult = 10000;
  }

  if (count > 30) {
    throw new Error("Too many attempts to generate a new project name");
  }

  const randomSuffix: number = Math.floor(Math.random() * mult);
  const newName: string = `${projectName}${randomSuffix}`;
  const existingProject: IProject = await findProject(newName);
  if (existingProject) {
    return generateNewProjectName(projectName, count + 1);
  } else {
    return newName;
  }
};

// @desc    Create a copy of an existing project
// @route   POST /api/projects/copy
// @access  Public
const copyProject = asyncHandler(async (req: any, res) => {
  const userId = getUserId(req, res);

  const { projectName } = req.body;
  const slugifiedProjectName = slugifyProjectName(projectName);
  let existingProject: IProject;

  try {
    existingProject = await findProject(slugifiedProjectName);
  } catch (e) {
    res.status(400);
    throw new Error(":( project not found :(");
  }

  const newProjectId: string = uuidv4();

  let newProjectName: string;

  try {
    newProjectName = await generateNewProjectName(
      removeTrailingDigits(slugifiedProjectName)
    );
  } catch (error) {
    res.status(400);
    throw new Error(`Error generating new project name: ${error}`);
  }

  try {
    const newProjectToCreate: IProject = {
      projectName: newProjectName,
      projectOwnerId: userId,
      projectDescription: existingProject.projectDescription,
      projectFiles: existingProject.projectFiles,
      projectStatus: "public",
      projectId: newProjectId,
      copiedFromId: existingProject.projectId,
      projectType: existingProject.projectType
    };

    const createdProject = await Project.create(newProjectToCreate);

    res.status(201).json({
      message: `Project "${createdProject.projectName}" created!`,
      projectId: createdProject.projectId,
      projectName: createdProject.projectName,
      userId: createdProject.projectOwnerId
    });
  } catch (error) {
    res.status(400);
    throw new Error(`Error creating project: ${error}`);
  }
});

export const getForksOfProject = asyncHandler(async (req: any, res) => {
  const projectName: string = slugifyProjectName(req.params.projectName);
  let projectId: string;

  try {
    const existingProject: IProject = await findProject(projectName);
    if (!existingProject) {
      res.status(400);
      throw new Error(":( project not found :(");
    }

    projectId = existingProject.projectId;

    const forks: IProject[] = await Project.find({
      copiedFromId: projectId
    });

    res.json(forks);
  } catch (error) {
    res.status(400);
    throw new Error(`Error fetching forks: ${error}`);
  }
});

// @desc    Check if the current user owns this project
// @route   POST /api/projects/check-ownership/:projectName
// @access  NOT Public
const checkOwnership = asyncHandler(async (req: any, res) => {
  const user = req.user;
  const projectName: string = slugifyProjectName(req.params.projectName);

  const existingProject: IProject = await findProject(projectName);
  if (!existingProject) {
    res.status(400);
    throw new Error(":( project not found :(");
  }

  if (existingProject.projectOwnerId !== user._id) {
    res.json({ isOwner: false });
  } else {
    res.json({ isOwner: true });
  }
});

const findProjectById = async (projectId: string): Promise<IProject> => {
  let starterExists: boolean = false;
  try {
    await fs.promises.access(
      `./backend/starters/${projectId}`,
      fs.constants.R_OK
    );
    starterExists = true;
  } catch (e) {
    starterExists = false;
  }

  if (starterExists) {
    try {
      const fileNames: string[] = await fs.promises.readdir(
        `./backend/starters/${projectId}`
      );
      const projectFiles: IProjectFile[] = [];
      for (const fileName of fileNames) {
        const fileContent: string = await fs.promises.readFile(
          `./backend/starters/${projectId}/${fileName}`,
          "utf-8"
        );
        projectFiles.push({
          fileName: fileName,
          fileContent: fileContent
        });
      }

      const starterProject: IProject = {
        projectName: projectId,
        projectDescription: "Starter project",
        projectFiles: projectFiles,
        projectId: projectId,
        projectStatus: "frozen",
        projectOwnerId: "0"
      };

      return starterProject;
    } catch (e) {
      throw new Error(
        `:( project with id ${projectId} could not be found in starter projects :(`
      );
    }
  } else {
    try {
      const existingProject: IProject = await Project.findOne({
        projectId: projectId
      });
      if (!existingProject) {
        throw new Error(
          `:( project with id ${projectId} could not be found in the database :(`
        );
      }
      return existingProject;
    } catch (e) {
      throw new Error(
        `:( project with id ${projectId} could not be found in the database :(`
      );
    }
  }
};

const changeProjectName = asyncHandler(async (req: any, res) => {
  const { projectId, newProjectName } = req.body;
  const slugifiedProjectName = slugifyProjectName(newProjectName);
  const foundProject: IProject = await findProject(slugifiedProjectName);
  if (foundProject) {
    res.status(400);
    throw new Error(
      `:( project with name ${slugifiedProjectName} already exists :(`
    );
  }

  if (!projectId || !newProjectName) {
    res.status(400);
    throw new Error("Missing projectId or newProjectName");
  }
  const existingProject = await findProjectById(projectId);
  if (!existingProject) {
    res.status(404);
    throw new Error(":( project not found :(");
  }
  if (req.user._id !== existingProject.projectOwnerId) {
    res.status(401);
    throw new Error("Not authorized to change project name");
  }

  try {
    await Project.findOneAndUpdate(
      { projectId },
      { projectName: slugifiedProjectName }
    );
  } catch (error) {
    console.error("Error updating project name:", error);
  }

  const project = await findProjectById(projectId);
  if (!project) {
    res.status(404);
    throw new Error(":( project not found :(");
  }

  res.json({
    message: "Project name updated",
    projectName: slugifiedProjectName,
    originalName: newProjectName
  });
});

const changeProjectDescription = asyncHandler(async (req: any, res) => {
  const { projectId, newProjectDescription } = req.body;

  if (!projectId || !newProjectDescription) {
    res.status(400);
    throw new Error("Missing projectId or newProjectDescription");
  }

  const existingProject = await findProjectById(projectId);
  if (!existingProject) {
    res.status(404);
    throw new Error(":( project not found :(");
  }
  if (req.user._id !== existingProject.projectOwnerId) {
    res.status(401);
    throw new Error("Not authorized to change project Description");
  }

  try {
    await Project.findOneAndUpdate(
      { projectId },
      { projectDescription: newProjectDescription }
    );
  } catch (error) {
    console.error("Error updating project description:", error);
  }
  const project = await findProjectById(projectId);
  if (!project) {
    res.status(404);
    throw new Error(":( project not found :(");
  }
  res.json({
    message: "Project description updated",
    projectDescription: project.projectDescription
  });
});

// @desc    Update an existing project
// @route   POST /api/projects/update
// @access  NOT Public
const updateProject = asyncHandler(async (req: any, res) => {
  const user = req.user;
  const projectName: string = slugifyProjectName(req.body.projectName);
  const projectFiles: IProjectFile[] = req.body.projectFiles;

  const existingProject = await findProject(projectName);
  if (!existingProject) {
    res.status(400);
    throw new Error(":( project not found :(");
  }

  if (existingProject.projectOwnerId !== user._id) {
    res.status(401);
    throw new Error("Not authorized to update this project");
  }

  const updates: any = { projectFiles: projectFiles };
  const findProj: any = { projectName: projectName };

  try {
    await Project.findOneAndUpdate(findProj, updates);
    res.status(201).json({
      message: `Project ${projectName} updated!`
    });
  } catch (error) {
    res.status(400);
    throw new Error(`Error updating project: ${error}`);
  }
});

const getProjectDescription = asyncHandler(async (req: any, res) => {
  const projectId: string = req.params.projectId;
  let project: IProject;

  if (!projectId) {
    res.status(400);
    throw new Error("Missing projectId");
  }

  project = await findProjectById(projectId);
  if (!project) {
    res.status(404);
    throw new Error(":( project not found :(");
  }

  res.json({
    projectDescription: project.projectDescription
  });
});

const getLatest = asyncHandler(async (req: any, res) => {
  const projects = await Project.find({}, ["projectName", "projectDescription", "updatedAt"]).sort({ updatedAt: -1 }).limit(50);
  res.json(projects);
});

// @desc    Get a project
// @route   GET /get/:projectId
// @access  Public
const getProject = asyncHandler(async (req: any, res) => {
  const projectName: string = slugifyProjectName(req.params.projectName);
  let project: IProject & { ownerUsername?: string };
  let ownerUsername: string;

  try {
    project = await findProject(projectName);
  } catch (e) {
    res.status(400);
    throw new Error(":( project not found :(");
  }

  try {
    const owner = await User.findById(project.projectOwnerId);
    ownerUsername = owner ? owner.username : ANON_USERNAME;
  } catch (e) {
    ownerUsername = ANON_USERNAME;
  }

  res.send({
    projectName: project.projectName,
    projectDescription: project.projectDescription,
    projectFiles: project.projectFiles,
    ownerUsername: ownerUsername
  });
});

const getProjectId = asyncHandler(async (req: any, res) => {
  const projectName: string = slugifyProjectName(req.params.projectName);
  let project: IProject;

  try {
    project = await findProject(projectName);
  } catch (e) {
    res.status(400);
    throw new Error(":( project not found :(");
  }

  res.json({ projectId: project.projectId });
});

// @desc    Render a project file, shows code for when you click on the file
// @route   GET /pf/:projectName/:filename
// @access  Public
const renderFile = asyncHandler(async (req: any, res) => {
  const projectName: string = slugifyProjectName(req.params.projectName);
  let fileName: string = req.params.filename;
  let project: IProject;

  try {
    project = await findProject(projectName);
  } catch (e) {
    res.status(400);
    throw new Error(":( project not found :(");
  }

  if (!fileName) {
    if (req.originalUrl.endsWith("/")) {
      fileName = project.projectType === "python" ? "main.py" : "index.html";
    } else {
      res.redirect(req.originalUrl + "/");
      return;
    }
  }

  const projectFile: IProjectFile | undefined = project.projectFiles.find(
    (file: IProjectFile) => file.fileName === fileName
  );

  if (!projectFile) {
    res.status(404);
    throw new Error(":( file not found :(");
  }

  if (fileName.endsWith(".html")) {
    res.setHeader("Content-Type", "text/html");
  }

  if (fileName.endsWith(".txt") || fileName.endsWith(".gltf") || fileName.endsWith("json")) {
    res.setHeader("Content-Type", "text/plain");
  }

  if (fileName.endsWith(".js")) {
    res.setHeader("Content-Type", "text/javascript");
  }

  if (fileName.endsWith(".css")) {
    res.setHeader("Content-Type", "text/css");
  }

  if (fileName.endsWith(".py")) {
    res.setHeader("Content-Type", "text/html");
    res.send(runPyThroughHTML(JSON.stringify(projectFile.fileContent)));
    return;
  }

  const imageMimeByExtension: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml"
  };

  const fileExtension = fileName.split(".").pop()?.toLowerCase() || "";
  const imageMimeType = imageMimeByExtension[fileExtension];

  if (imageMimeType) {
    const imageData = projectFile.fileContent || "";

    if (imageData.startsWith("data:")) {
      const base64Content = imageData.split(",")[1] || "";
      res.setHeader("Content-Type", imageMimeType);
      res.send(Buffer.from(base64Content, "base64"));
      return;
    }
  }

  res.send(projectFile.fileContent);
});

const allProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find();
  res.json(projects);
});

export {
  createProject,
  updateProject,
  checkOwnership,
  getProject,
  copyProject,
  renderFile,
  findProjectById,
  changeProjectName,
  changeProjectDescription,
  getProjectId,
  getProjectDescription,
  getLatest,
  allProjects
};
