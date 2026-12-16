const express = require("express");
const c = require("../controllers/cmsController");
const ownerOnly = require("../middleware/owner");

const router = express.Router();

router.get("/schema", c.getSchema);
router.get("/pages/:slug", c.pageGuard, c.getPage);
router.put("/pages/:slug", c.pageGuard, c.putPage);
router.get("/entries/:type", c.typeGuard, c.listEntries);
router.post("/entries/:type", c.typeGuard, c.createEntry);
router.put("/entries/:type/:id", c.typeGuard, c.updateEntry);
router.delete("/entries/:type/:id", c.typeGuard, c.deleteEntry);
router.post("/media", express.raw({ type: ["image/png", "image/jpeg", "image/webp", "image/gif"], limit: "1500kb" }), c.uploadMedia);
router.get("/submissions", c.listSubmissions);
router.patch("/submissions/:id", c.updateSubmission);
router.delete("/submissions/:id", c.deleteSubmission);
router.get("/access", ownerOnly, c.getAccess);
router.put("/access/:id", ownerOnly, c.setAccess);

module.exports = router;
