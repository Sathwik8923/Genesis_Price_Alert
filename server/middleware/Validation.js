const Joi = require('joi');

const signupValidation = (req, res, next) => {
    const schema = Joi.object({
        name: Joi.string().min(3).max(100).required(),
        email: Joi.string().email().required(),
        password: Joi.string().min(8).max(100).required()
    });
    const { error } = schema.validate(req.body);
    if (error) {
        return res.status(400)
            .json({ message: "Bad request", error })
    }
    next();
}
const loginValidation = (req, res, next) => {
    const schema = Joi.object({
        email: Joi.string().email().required(),
        password: Joi.string().min(8).max(100).required()
    });
    const { error } = schema.validate(req.body);
    if (error) {
        return res.status(400)
            .json({ message: "Bad request", error })
    }
    next();
}
const forgotPasswordValidation = (req, res, next) => {
    const schema = Joi.object({
        email: Joi.string().email().required()
    });
    const { error } = schema.validate(req.body);
    if (error) return res.status(400).json({ message: "Bad request", error });
    next();
};

const resetPasswordValidation = (req, res, next) => {
    const schema = Joi.object({
        email: Joi.string().email().required(),
        token: Joi.string().required(),
        password: Joi.string().min(8).max(100).required()
    });
    const { error } = schema.validate(req.body);
    if (error) return res.status(400).json({ message: "Bad request", error });
    next();
};

const verifyValidation = (req, res, next) => {
    const schema = Joi.object({
        email: Joi.string().email().required(),
        token: Joi.string().required(),
        password: Joi.string().max(100).required()
    });
    const { error } = schema.validate(req.body);
    if (error) return res.status(400).json({ message: "Bad request", error });
    next();
};

module.exports = {
    verifyValidation,
    signupValidation,
    loginValidation,
    forgotPasswordValidation,
    resetPasswordValidation
};