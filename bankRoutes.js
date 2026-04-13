const express = require("express");
const mongoose = require("mongoose");
const Account = require("../models/Account");
const Transaction = require("../models/Transaction");

const router = express.Router();

// Transfer Money
router.post("/transfer", async (req, res) => {
    const { fromId, toId, amount } = req.body;

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const from = await Account.findById(fromId).session(session);
        const to = await Account.findById(toId).session(session);

        if (!from || !to) {
            throw new Error("Account not found");
        }

        if (from.balance < amount) {
            throw new Error("Insufficient balance");
        }

        // Deduct & Add
        from.balance -= amount;
        to.balance += amount;

        await from.save({ session });
        await to.save({ session });

        // Log transaction
        await Transaction.create([{
            fromAccount: fromId,
            toAccount: toId,
            amount,
            status: "SUCCESS"
        }], { session });

        await session.commitTransaction();
        session.endSession();

        res.json({ message: "Transfer successful" });

    } catch (err) {
        await session.abortTransaction();
        session.endSession();

        // Log failed transaction
        await Transaction.create({
            fromAccount: fromId,
            toAccount: toId,
            amount,
            status: "FAILED"
        });

        res.status(400).json({ error: err.message });
    }
});

module.exports = router;