{
  "targets": [
    {
      "target_name": "overlay",
      "sources": ["overlay.cc"],
      "include_dirs": [
        "<!@(node -p \"require('node-addon-api').include\")"
      ],
      "defines": ["NAPI_DISABLE_CPP_EXCEPTIONS"],
      "libraries": ["-luser32"],
      "msvs_settings": {
        "VCCLCompilerTool": {
          "ExceptionHandling": 1
        }
      },
      "conditions": [
        [
          "OS=='win'",
          {
            "defines": ["_WIN32_WINNT=0x0A00"]
          }
        ]
      ]
    }
  ]
}
