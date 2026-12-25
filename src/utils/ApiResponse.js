class ApiResponse {
  static send(res, statusCode, message, data = null, meta = null) {
    const payload = {
      success: statusCode >= 200 && statusCode < 300,
      message,
      ...(data !== null && { data }),
      ...(meta !== null && { meta }),
    };
    return res.status(statusCode).json(payload);
  }

  static ok(res, data = null, message = 'Success', meta = null) {
    return this.send(res, 200, message, data, meta);
  }

  static created(res, data = null, message = 'Resource created successfully') {
    return this.send(res, 201, message, data);
  }

  static noContent(res) {
    return res.status(204).send();
  }
}

module.exports = ApiResponse;
