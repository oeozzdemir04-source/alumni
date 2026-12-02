const MailService = require('../services/MailService');
const WeatherService = require('../services/WeatherService');

const ApiExternalServiceController = {
  // GET /api/services/status
  status(req, res) {
    res.json({
      architecture: 'Controller -> Service -> Provider',
      services: [
        MailService.getStatus(),
        WeatherService.getStatus(),
      ],
    });
  },

  // GET /api/services/weather?city=Istanbul
  async weather(req, res, next) {
    try {
      const city = (req.query.city || 'Istanbul').trim();
      const data = await WeatherService.getCityWeather(city);
      if (data.error) {
        return res.status(404).json(data);
      }
      res.json({
        architecture: 'ApiExternalServiceController -> WeatherService -> OpenMeteoProvider',
        weather: data,
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = ApiExternalServiceController;
