/* Frame Time — ExtendScript Host (ES3 compatible) */

function FRAME_TIME_escapeStr(str) {
    var s = String(str);
    var out = "";
    var i, ch, code;
    for (i = 0; i < s.length; i++) {
        ch = s.charAt(i);
        if (ch === "\\") { out += "\\\\"; }
        else if (ch === "\"") { out += "\\\""; }
        else if (ch === "\n") { out += "\\n"; }
        else if (ch === "\r") { out += "\\r"; }
        else if (ch === "\t") { out += "\\t"; }
        else {
            code = s.charCodeAt(i);
            if (code < 32) {
                out += " ";
            } else {
                out += ch;
            }
        }
    }
    return "\"" + out + "\"";
}

function FRAME_TIME_getDefaultFolder() {
    var folder = new Folder(Folder.userData.fsName + "/Frame_Time");
    if (!folder.exists) {
        folder.create();
    }
    return folder;
}

function FRAME_TIME_getConfigFile() {
    return new File(FRAME_TIME_getDefaultFolder().fsName + "/storage_path.txt");
}

function FRAME_TIME_getDataDir() {
    try {
        var cfg = FRAME_TIME_getConfigFile();
        if (cfg.exists) {
            cfg.encoding = "UTF-8";
            if (cfg.open("r")) {
                var customPath = cfg.read().replace(/^\s+|\s+$/g, "");
                cfg.close();
                if (customPath.length > 0) {
                    var customFolder = new Folder(customPath);
                    if (!customFolder.exists) {
                        customFolder.create();
                    }
                    if (customFolder.exists) {
                        return customFolder.fsName;
                    }
                }
            }
        }
    } catch (e) {}
    return FRAME_TIME_getDefaultFolder().fsName;
}

function FRAME_TIME_getDataFile() {
    return new File(FRAME_TIME_getDataDir() + "/data.json");
}

function FRAME_TIME_chooseDataDir() {
    try {
        var currentDir = FRAME_TIME_getDataDir();
        var picked = Folder.selectDialog("Select folder for Frame Time data & cache");
        if (!picked) {
            return "{\"ok\":false,\"cancelled\":true}";
        }
        var targetFolder = new Folder(picked.fsName);
        if (!targetFolder.exists) {
            targetFolder.create();
        }
        var targetData = new File(targetFolder.fsName + "/data.json");
        var hasExisting = targetData.exists && targetData.length > 2;

        if (!hasExisting) {
            var oldData = new File(currentDir + "/data.json");
            if (oldData.exists) {
                oldData.copy(targetData.fsName);
            }
        }

        var cfg = FRAME_TIME_getConfigFile();
        cfg.encoding = "UTF-8";
        if (cfg.open("w")) {
            cfg.write(targetFolder.fsName);
            cfg.close();
        }

        return "{\"ok\":true,\"path\":" + FRAME_TIME_escapeStr(targetFolder.fsName) + ",\"hasExisting\":" + (hasExisting ? "true" : "false") + "}";
    } catch (err) {
        return "{\"ok\":false,\"error\":" + FRAME_TIME_escapeStr(err.toString()) + "}";
    }
}

function FRAME_TIME_resetDataDir() {
    try {
        var oldData = FRAME_TIME_getDataFile();
        var oldContent = "";
        if (oldData.exists) {
            oldData.encoding = "UTF-8";
            if (oldData.open("r")) {
                oldContent = oldData.read();
                oldData.close();
            }
        }
        var cfg = FRAME_TIME_getConfigFile();
        if (cfg.exists) {
            cfg.remove();
        }
        var defFile = FRAME_TIME_getDataFile();
        if (!defFile.exists && oldContent.length > 2) {
            defFile.encoding = "UTF-8";
            if (defFile.open("w")) {
                defFile.write(oldContent);
                defFile.close();
            }
        }
        return FRAME_TIME_getDataDir();
    } catch (err) {
        return FRAME_TIME_getDefaultFolder().fsName;
    }
}

function FRAME_TIME_openDataDir() {
    try {
        var folder = new Folder(FRAME_TIME_getDataDir());
        if (!folder.exists) {
            folder.create();
        }
        folder.execute();
        return "true";
    } catch (err) {
        return "false";
    }
}

function FRAME_TIME_getSnapshot() {
    try {
        var proj = app.project;
        if (!proj) {
            return "{\"ok\":false}";
        }

        var isSaved = (proj.file !== null && proj.file !== undefined);
        var projectName = isSaved ? proj.file.displayName : "Untitled Project";
        var projectPath = isSaved ? proj.file.fsName : "";

        var isRendering = false;
        try {
            if (proj.renderQueue && proj.renderQueue.rendering) {
                isRendering = true;
            }
        } catch (e1) {}

        var numItems = 0;
        try { numItems = proj.numItems; } catch (e2) {}

        var compSig = "none";
        try {
            var activeItem = proj.activeItem;
            if (activeItem && activeItem instanceof CompItem) {
                var selLayers = activeItem.selectedLayers ? activeItem.selectedLayers.length : 0;
                var selProps = activeItem.selectedProperties ? activeItem.selectedProperties.length : 0;
                var layerSig = "";
                if (selLayers > 0) {
                    try {
                        var l0 = activeItem.selectedLayers[0];
                        layerSig = l0.index + ":" + l0.inPoint.toFixed(2) + ":" + l0.outPoint.toFixed(2) + ":" + l0.startTime.toFixed(2);
                        if (l0.transform && l0.transform.position) {
                            layerSig += ":" + String(l0.transform.position.value);
                        }
                    } catch (e3) {}
                }
                var propKeys = 0;
                if (selProps > 0) {
                    try {
                        propKeys = activeItem.selectedProperties[0].numKeys || 0;
                    } catch (e4) {}
                }
                compSig = activeItem.name + "|" + activeItem.numLayers + "|" + activeItem.time.toFixed(3) + "|" + selLayers + "|" + selProps + "|" + layerSig + "|" + propKeys;
            }
        } catch (e5) {}

        var isDirty = false;
        try { isDirty = Boolean(proj.dirty); } catch (e6) {}

        var activitySig = numItems + "::" + compSig + "::" + (isDirty ? "1" : "0");

        return "{" +
            "\"ok\":true," +
            "\"isSaved\":" + (isSaved ? "true" : "false") + "," +
            "\"projectName\":" + FRAME_TIME_escapeStr(projectName) + "," +
            "\"projectPath\":" + FRAME_TIME_escapeStr(projectPath) + "," +
            "\"isRendering\":" + (isRendering ? "true" : "false") + "," +
            "\"activitySig\":" + FRAME_TIME_escapeStr(activitySig) +
            "}";
    } catch (err) {
        return "{\"ok\":false,\"error\":" + FRAME_TIME_escapeStr(err.toString()) + "}";
    }
}

function FRAME_TIME_readData() {
    try {
        var f = FRAME_TIME_getDataFile();
        if (!f.exists) {
            return "";
        }
        f.encoding = "UTF-8";
        if (!f.open("r")) {
            return "";
        }
        var content = f.read();
        f.close();
        return content;
    } catch (err) {
        return "";
    }
}

function FRAME_TIME_writeData(jsonStr) {
    try {
        var f = FRAME_TIME_getDataFile();
        f.encoding = "UTF-8";
        if (!f.open("w")) {
            return "false";
        }
        f.write(jsonStr);
        f.close();
        return "true";
    } catch (err) {
        return "false";
    }
}

function FRAME_TIME_exportCSV(csvContent, defaultName) {
    try {
        var name = defaultName || "frame_time_report.csv";
        var target = File.saveDialog("Export Frame Time Report", "CSV Files:*.csv");
        if (!target) {
            return "cancelled";
        }
        var path = target.fsName;
        if (path.toLowerCase().slice(-4) !== ".csv") {
            target = new File(path + ".csv");
        }
        target.encoding = "UTF-8";
        if (!target.open("w")) {
            return "error";
        }
        // UTF-8 BOM for clean Excel Persian/Unicode support
        target.write("\uFEFF" + csvContent);
        target.close();
        return target.fsName;
    } catch (err) {
        return "error";
    }
}
